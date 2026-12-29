import { wikisTable } from "@repo/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { heroAssetsKey, heroKey, heroMetaKey } from "../src/routes/v1/heroes";
import { loreKey } from "../src/routes/v1/wikis";
import { DEFAULT_RANK } from "@repo/utils";
import { createApi } from "./helpers/api";
import { resetDatabase, withDatabase } from "./helpers/database";
import { HEROES, listRow, loreRow } from "./helpers/seed";

const LORE = loreRow(9, "list:all");
const HERO_LIST = expect.arrayContaining(HEROES.map(listRow));

beforeAll(async () => {
	await withDatabase((db) => db.insert(wikisTable).values(LORE));
});
afterAll(resetDatabase);

describe("the hero list and the lore routes", () => {
	it("serve their own bodies with the hero list first", async () => {
		const { get, kv } = createApi();

		expect((await get("/v1/heroes/list")).body).toEqual(HERO_LIST);
		expect((await get("/v1/wikis/list:all")).body).toEqual(LORE);
		expect(new Set(kv.puts.map((put) => put.key)).size).toBe(2);
	});

	it("serve their own bodies with the lore first", async () => {
		const { get, kv } = createApi();

		expect((await get("/v1/wikis/list:all")).body).toEqual(LORE);
		expect((await get("/v1/heroes/list")).body).toEqual(HERO_LIST);
		expect(new Set(kv.puts.map((put) => put.key)).size).toBe(2);
	});
});

describe("the spellings of one name", () => {
	it("share one cache entry on each route", async () => {
		const { get, kv } = createApi();

		for (const name of ["chang'e", "chang_e"]) {
			await get(`/v1/heroes/${name}/${DEFAULT_RANK}`);
			await get(`/v1/heroes/assets/${name}`);
			await get(`/v1/heroes/meta?name=${name}`);
			await get(`/v1/wikis/${name}`);
		}

		expect([...kv.entries.keys()].sort()).toEqual(
			[
				heroKey("chang_e", DEFAULT_RANK),
				heroAssetsKey("chang_e"),
				heroMetaKey("chang_e", DEFAULT_RANK),
				loreKey("chang_e"),
			].sort(),
		);
	});
});
