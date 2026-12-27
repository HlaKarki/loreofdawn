import { wikisTable } from "@repo/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApi, SYNC_TOKEN } from "./helpers/api";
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

	it("drops the cached hero list when every hero cache is deleted", async () => {
		const { get, request, kv } = createApi();
		await get("/v1/heroes/list");
		const [listKey] = [...kv.entries.keys()];

		const response = await request("/v1/heroes/all", {
			method: "DELETE",
			headers: { Authorization: `Bearer ${SYNC_TOKEN}` },
		});

		expect(response.status).toBe(200);
		expect(kv.entries.has(listKey)).toBe(false);
	});
});
