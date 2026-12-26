import { network } from "./network";

const KEY_ID = "ins_fake_key_id";
const algorithm = {
	name: "RSASSA-PKCS1-v1_5",
	modulusLength: 2048,
	publicExponent: new Uint8Array([1, 0, 1]),
	hash: "SHA-256",
};

const keys = (await crypto.subtle.generateKey(algorithm, true, [
	"sign",
	"verify",
])) as CryptoKeyPair;

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

// Serves the public key so the real Clerk SDK verifies the signature of `sessionToken`.
export function serveClerkKeys() {
	network.use(async (request) => {
		if (request.url !== "https://api.clerk.com/v1/jwks") return null;
		const jwk = (await crypto.subtle.exportKey("jwk", keys.publicKey)) as JsonWebKey;
		return Response.json({ keys: [{ ...jwk, kid: KEY_ID, use: "sig", alg: "RS256" }] });
	});
}

export async function sessionToken(userId: string, keyId = KEY_ID) {
	const now = Math.floor(Date.now() / 1000);
	const unsigned = `${encode({ alg: "RS256", typ: "JWT", kid: keyId })}.${encode({
		sub: userId,
		iat: now,
		nbf: now - 10,
		exp: now + 600,
	})}`;
	const signature = await crypto.subtle.sign(
		algorithm.name,
		keys.privateKey,
		new TextEncoder().encode(unsigned),
	);
	return `${unsigned}.${Buffer.from(signature).toString("base64url")}`;
}
