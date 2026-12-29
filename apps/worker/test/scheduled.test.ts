import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RANK_IDS } from "@repo/utils";
import worker from "../src/index";
import { DEFAULT_RANK } from "@repo/utils";
import { createApi, createContext, ML_URL_PREFIX } from "./helpers/api";
import { resetDatabase } from "./helpers/database";
import { network } from "./helpers/network";
import { HEROES } from "./helpers/seed";

// Only the hero list asks for `fields`, so every other stage gets no records and writes no rows.
beforeEach(() => {
	network.use(async (request) => {
		if (!request.url.startsWith(ML_URL_PREFIX)) return null;
		const { fields } = (await request.json()) as { fields?: string[] };
		const records = fields
			? HEROES.map((hero) => ({ data: { hero: { data: { heroid: hero.id, name: hero.name } } } }))
			: [];
		return Response.json({ code: 0, message: "", data: { records } });
	});
});

afterEach(() => vi.restoreAllMocks());
// The sync rewrites the hero list.
afterAll(resetDatabase);

async function runCron() {
	const api = createApi();
	const event = { cron: "0 */3 * * *", scheduledTime: Date.now(), noRetry() {} };
	await worker.scheduled(event, api.env, createContext());
	return api;
}

describe("the scheduled handler", () => {
	it("runs the sync, logs its summary and writes no KV keys", async () => {
		const log = vi.spyOn(console, "log");

		const { kv } = await runCron();

		// The list, the profiles, and 2 matchup, 1 meta and 1 graph call for each rank.
		expect(network.calls).toHaveLength(2 + 4 * RANK_IDS.length);
		expect(log).toHaveBeenCalledWith(
			expect.stringMatching(/^\[ml-sync\] ok in \d+ms$/),
			expect.stringContaining(`{"name":"heroList","rows":${HEROES.length}}`),
		);
		expect(kv.puts).toEqual([]);
	});

	it("leaves nothing that a display name request would be answered with", async () => {
		const { get } = await runCron();

		const { body } = await get(`/v1/heroes/Edith/${DEFAULT_RANK}`);

		expect(Object.keys(body as object).sort()).toEqual(["graph", "matchups", "meta", "profile"]);
	});
});
