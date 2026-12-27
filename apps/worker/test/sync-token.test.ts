import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bindings } from "../src/types";
import { createApi, ML_URL_PREFIX, SYNC_TOKEN } from "./helpers/api";
import { network } from "./helpers/network";

const REJECTED: [string, Record<string, string>][] = [
	["a wrong token", { Authorization: "Bearer wrong" }],
	["a longer token", { Authorization: `Bearer ${SYNC_TOKEN}x` }],
	["a shorter token", { Authorization: `Bearer ${SYNC_TOKEN.slice(0, -1)}` }],
	["an empty token", { Authorization: "Bearer " }],
	["no Authorization header", {}],
];

afterEach(() => vi.restoreAllMocks());

async function sync(headers: Record<string, string>, overrides: Partial<Bindings> = {}) {
	const { request } = createApi(overrides);
	const response = await request("/internal/sync", { method: "POST", headers });
	return { status: response.status, apiCalls: network.calls.length };
}

const UNTOUCHED = { status: 401, apiCalls: 0 };

describe("POST /internal/sync", () => {
	it.each(REJECTED)("rejects %s", async (_case, headers) => {
		expect(await sync(headers)).toEqual(UNTOUCHED);
	});

	it.each(["", undefined])("rejects every request when the secret is %j", async (secret) => {
		const overrides = { SYNC_SECRET_TOKEN: secret as string };

		for (const [, headers] of [...REJECTED, ["", { Authorization: `Bearer ${secret}` }] as const]) {
			expect(await sync(headers, overrides)).toEqual(UNTOUCHED);
		}
	});

	it("lets the right token through", async () => {
		network.use((request) =>
			request.url.startsWith(ML_URL_PREFIX) ? new Response(null, { status: 503 }) : null,
		);

		// The sync answers 500 because the stats API is down here, which still proves the token passed.
		expect(await sync({ Authorization: `Bearer ${SYNC_TOKEN}` })).toEqual({
			status: 500,
			apiCalls: 1,
		});
	});

	it("compares SHA-256 digests, so neither the length nor the first wrong byte shows", async () => {
		const digest = vi.spyOn(crypto.subtle, "digest");

		await sync({ Authorization: "Bearer wrong" });

		const hashed = digest.mock.calls.map(([algorithm, data]) => [
			algorithm,
			new TextDecoder().decode(data as Uint8Array),
		]);
		expect(hashed).toContainEqual(["SHA-256", "wrong"]);
		expect(hashed).toContainEqual(["SHA-256", SYNC_TOKEN]);
	});
});
