import { createMiddleware } from "hono/factory";
import type { Env } from "@/types";

const sha256 = async (value: string) =>
	new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));

// Workers has crypto.subtle.timingSafeEqual but Node does not, so the compare is written out.
export function sameBytes(a: Uint8Array, b: Uint8Array) {
	let difference = a.length ^ b.length;
	for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
	return difference === 0;
}

async function sameToken(given: string, expected: string) {
	const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
	return sameBytes(a, b);
}

export const requireSyncToken = createMiddleware<Env>(async (c, next) => {
	const token = c.req.header("Authorization")?.replace("Bearer ", "");
	const expected = c.env.SYNC_SECRET_TOKEN;
	if (!expected || !token || !(await sameToken(token, expected))) {
		return c.json({ error: "unauthorized" }, 401);
	}
	await next();
});
