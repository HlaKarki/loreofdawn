import { heroGraphDataTable, heroMatchupTable, heroMetaDataTable } from "@repo/database";
import { RANK_IDS } from "@repo/utils";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApi } from "./helpers/api";
import { resetDatabase, withDatabase } from "./helpers/database";
import { heroByUrlName, matchupRow, metaRow, profileRow } from "./helpers/seed";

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
