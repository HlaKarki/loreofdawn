import { afterEach, describe, expect, it, vi } from "vitest";
import { heroKey } from "../src/routes/v1/heroes";
import { loreKey } from "../src/routes/v1/wikis";
import { createApi, SYNC_TOKEN } from "./helpers/api";
import { network } from "./helpers/network";
import { OVERALL } from "./helpers/seed";

type Route = [method: string, path: string];

const WIKI_DELETE: Route = ["DELETE", "/v1/wikis/edith"];
const ROUTES: Route[] = [["DELETE", "/v1/heroes/edith"], WIKI_DELETE, ["POST", "/internal/sync"]];

const HERO_ENTRY = heroKey("edith", OVERALL);
const CACHED = [HERO_ENTRY, loreKey("edith")];

const REJECTED: [string, Record<string, string>][] = [
	["a wrong token", { Authorization: "Bearer wrong" }],
	["a longer token", { Authorization: `Bearer ${SYNC_TOKEN}x` }],
	["a shorter token", { Authorization: `Bearer ${SYNC_TOKEN.slice(0, -1)}` }],
	["an empty token", { Authorization: "Bearer " }],
	["no Authorization header", {}],
];

afterEach(() => vi.restoreAllMocks());

async function send(
	[method, path]: Route,
	headers: Record<string, string>,
	secret: string | undefined = SYNC_TOKEN,
) {
	const api = createApi({ SYNC_SECRET_TOKEN: secret as string });
	for (const key of CACHED) await api.kv.put(key, "{}");
	const response = await api.request(path, { method, headers });
	return {
		status: response.status,
		cached: CACHED.filter((key) => api.kv.entries.has(key)),
		apiCalls: network.calls.length,
	};
}

const UNTOUCHED = { status: 401, cached: CACHED, apiCalls: 0 };

describe.each(ROUTES)("%s %s", (...route) => {
	it.each(REJECTED)("rejects %s", async (_case, headers) => {
		expect(await send(route, headers)).toEqual(UNTOUCHED);
	});

	it.each(["", undefined])("rejects every request when the secret is %j", async (secret) => {
		for (const [, headers] of [...REJECTED, ["", { Authorization: `Bearer ${secret}` }] as const]) {
			const api = createApi({ SYNC_SECRET_TOKEN: secret as string });
			for (const key of CACHED) await api.kv.put(key, "{}");
			const response = await api.request(route[1], { method: route[0], headers });

			expect(response.status).toBe(401);
			expect([...api.kv.entries.keys()]).toEqual(CACHED);
		}
		expect(network.calls).toEqual([]);
	});
});

describe("the sync token check", () => {
	it("lets the right token through", async () => {
		const sent = await send(WIKI_DELETE, { Authorization: `Bearer ${SYNC_TOKEN}` });

		expect(sent).toMatchObject({ status: 200, cached: [HERO_ENTRY] });
	});

	it("compares SHA-256 digests, so neither the length nor the first wrong byte shows", async () => {
		const digest = vi.spyOn(crypto.subtle, "digest");

		await send(WIKI_DELETE, { Authorization: "Bearer wrong" });

		const hashed = digest.mock.calls.map(([algorithm, data]) => [
			algorithm,
			new TextDecoder().decode(data as Uint8Array),
		]);
		expect(hashed).toContainEqual(["SHA-256", "wrong"]);
		expect(hashed).toContainEqual(["SHA-256", SYNC_TOKEN]);
	});
});
