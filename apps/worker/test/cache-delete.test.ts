import { heroMetaDataTable, wikisTable } from "@repo/database";
import { and, eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { heroAssetsKey, heroKey, heroMetaKey } from "../src/routes/v1/heroes";
import { loreKey } from "../src/routes/v1/wikis";
import { RANK_LABEL } from "../src/services/ml-sync/run";
import { createApi, SYNC_TOKEN } from "./helpers/api";
import { withDatabase } from "./helpers/database";
import { heroByUrlName, loreRow, metaRow, type Rank } from "./helpers/seed";

const AUTHORIZED = { method: "DELETE", headers: { Authorization: `Bearer ${SYNC_TOKEN}` } };
const OVERALL = RANK_LABEL[101];

beforeAll(async () => {
	await withDatabase((db) => db.insert(wikisTable).values(loreRow(8, "a:b")));
});

describe("the spellings of one name", () => {
	it("share one cache entry on each route", async () => {
		const { get, kv } = createApi();

		for (const name of ["chang'e", "chang_e"]) {
			await get(`/v1/heroes/${name}/${OVERALL}`);
			await get(`/v1/heroes/assets/${name}`);
			await get(`/v1/heroes/meta?name=${name}`);
			await get(`/v1/wikis/${name}`);
		}

		expect([...kv.entries.keys()].sort()).toEqual(
			[
				heroKey("chang_e", OVERALL),
				heroAssetsKey("chang_e"),
				heroMetaKey("chang_e", OVERALL),
				loreKey("chang_e"),
			].sort(),
		);
	});

	it("are all cleared by a delete of another spelling", async () => {
		const { get, request, kv } = createApi();
		await get(`/v1/heroes/chang'e/${OVERALL}`);
		await get("/v1/heroes/assets/chang'e");
		await get("/v1/wikis/chang'e");

		await request("/v1/heroes/chang-e", AUTHORIZED);
		await request("/v1/wikis/Chang%20E", AUTHORIZED);

		expect([...kv.entries.keys()]).toEqual([]);
	});

	it("are cleared by a delete of everything", async () => {
		const { get, request, kv } = createApi();
		await get(`/v1/heroes/yi_sun-shin/${OVERALL}`);
		await get("/v1/heroes/assets/lapu_lapu");
		await get("/v1/wikis/chang_e");
		expect(kv.entries.size).toBe(3);

		await request("/v1/heroes/all", AUTHORIZED);
		await request("/v1/wikis/all", AUTHORIZED);

		expect([...kv.entries.keys()]).toEqual([]);
	});
});

describe("deleting a cached entry", () => {
	it("drops a lore whose name holds a colon", async () => {
		const { get, request, kv } = createApi();
		await get("/v1/wikis/a%3Ab");
		expect(kv.entries.size).toBe(1);

		expect((await request("/v1/wikis/a%3Ab", AUTHORIZED)).status).toBe(200);

		expect([...kv.entries.keys()]).toEqual([]);
	});
});

const EDITH = heroByUrlName("edith");

async function setWinRate(rank: Rank, winRate: number) {
	await withDatabase((db) =>
		db
			.update(heroMetaDataTable)
			.set({ win_rate: winRate })
			.where(and(eq(heroMetaDataTable.id, EDITH.id), eq(heroMetaDataTable.rank, rank))),
	);
}

describe.each(["edith", "all"])("DELETE /v1/heroes/%s", (target) => {
	const ranks = Object.values(RANK_LABEL);

	afterEach(async () => {
		for (const rank of ranks) await setWinRate(rank, metaRow(EDITH, rank).win_rate);
	});

	it.each(ranks)("makes the next %s read come from the database", async (rank) => {
		const { get, request } = createApi();
		const read = async () => {
			const { body } = await get(`/v1/heroes/edith/${rank}`);
			return (body as { meta: { win_rate: number } }).meta.win_rate;
		};
		const before = metaRow(EDITH, rank).win_rate;
		const after = before + 0.25;

		expect(await read()).toBe(before);
		await setWinRate(rank, after);
		expect(await read()).toBe(before);

		expect((await request(`/v1/heroes/${target}`, AUTHORIZED)).status).toBe(200);

		expect(await read()).toBe(after);
	});
});
