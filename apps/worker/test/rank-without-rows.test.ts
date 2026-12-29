import { heroGraphDataTable, heroMatchupTable, heroMetaDataTable } from "@repo/database";
import { RANK_IDS } from "@repo/utils";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApi } from "./helpers/api";
import { resetDatabase, withDatabase } from "./helpers/database";
import { graphRow, HEROES, heroByUrlName, matchupRow, metaRow, profileRow } from "./helpers/seed";

// Stands for a rank the list has just gained and no sync has filled.
const [, EMPTY_RANK, HALF_SYNCED_RANK] = RANK_IDS;
const edith = heroByUrlName("edith");

beforeAll(async () => {
	await withDatabase(async (db) => {
		for (const table of [heroMetaDataTable, heroMatchupTable, heroGraphDataTable]) {
			await db.delete(table).where(eq(table.rank, EMPTY_RANK));
		}
		await db.delete(heroGraphDataTable).where(eq(heroGraphDataTable.rank, HALF_SYNCED_RANK));
	});
});
afterAll(resetDatabase);

describe("a rank with no rows yet", () => {
	it.each([
		["/v1/heroes?include=meta&", []],
		["/v1/heroes/meta?name=all&", []],
		["/v1/heroes/meta?name=edith&", []],
		["/v1/heroes/table?", []],
		["/v1/heroes/matchups?", []],
		["/v1/heroes/quadrant_data?", []],
		["/v1/heroes/stats_by_role?", { data: [] }],
	])("answers %s with nothing", async (path, body) => {
		const { get } = createApi();

		expect(await get(`${path}rank=${EMPTY_RANK}`)).toEqual({ status: 200, body });
	});

	it("answers the hero route with the profile alone", async () => {
		const { get } = createApi();

		expect(await get(`/v1/heroes/${edith.urlName}/${EMPTY_RANK}`)).toEqual({
			status: 200,
			body: { profile: profileRow(edith), meta: null, matchups: null, graph: null },
		});
	});

	it("answers the hero route with the parts a half finished sync has stored", async () => {
		const { get } = createApi();

		expect((await get(`/v1/heroes/${edith.urlName}/${HALF_SYNCED_RANK}`)).body).toEqual({
			profile: profileRow(edith),
			meta: metaRow(edith, HALF_SYNCED_RANK),
			matchups: matchupRow(edith, HALF_SYNCED_RANK),
			graph: null,
		});
	});
});

const EVERY_ROUTE = [
	"/v1/heroes?include=meta&",
	"/v1/heroes?include=meta,matchups,graph&",
	"/v1/heroes/meta?name=all&",
	"/v1/heroes/meta?name=edith&",
	"/v1/heroes/table?",
	"/v1/heroes/matchups?",
	"/v1/heroes/stats_by_role?",
].map((path) => `${path}rank=${EMPTY_RANK}`);
EVERY_ROUTE.push(`/v1/heroes/${edith.urlName}/${EMPTY_RANK}`);

const STATS = [
	[heroMetaDataTable, metaRow],
	[heroMatchupTable, matchupRow],
	[heroGraphDataTable, graphRow],
] as const;

type Stats = (typeof STATS)[number];

const store = ([table, build]: Stats) =>
	withDatabase((db) =>
		db.insert(table).values(HEROES.map((hero) => build(hero, EMPTY_RANK)) as never),
	);

describe("the first sync of a rank", () => {
	afterEach(() =>
		withDatabase(async (db) => {
			for (const [table] of STATS) await db.delete(table).where(eq(table.rank, EMPTY_RANK));
		}),
	);

	it.each(EVERY_ROUTE)("shows on the next read of %s", async (path) => {
		const { get, kv } = createApi();
		const before = await get(path);
		expect(kv.puts).toEqual([]);

		for (const stats of STATS) await store(stats);
		const after = await get(path);

		expect(after.status).toBe(200);
		expect(after.body).not.toEqual(before.body);
		expect(kv.puts).toHaveLength(1);
	});

	it.each([
		["/v1/heroes?include=meta,matchups&", "matchups"],
		["/v1/heroes?include=meta,graph&", "graph"],
	])("shows on %s once the %s it asked for are stored", async (path, part) => {
		const { get, kv } = createApi();
		await store(STATS[0]);

		await get(`${path}rank=${EMPTY_RANK}`);
		expect(kv.puts).toEqual([]);

		for (const stats of STATS.slice(1)) await store(stats);
		const { body } = await get(`${path}rank=${EMPTY_RANK}`);

		expect((body as object[])[0]).toHaveProperty(part);
		expect(kv.puts).toHaveLength(1);
	});

	it("shows on the hero route while the sync is half way through", async () => {
		const { get } = createApi();
		const path = `/v1/heroes/${edith.urlName}/${EMPTY_RANK}`;
		await store(STATS[1]);
		expect((await get(path)).body).toMatchObject({ meta: null });

		await store(STATS[0]);

		expect((await get(path)).body).toMatchObject({ meta: metaRow(edith, EMPTY_RANK) });
	});
});
