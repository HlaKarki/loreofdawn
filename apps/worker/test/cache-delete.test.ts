import { wikisTable } from "@repo/database";
import { beforeAll, describe, expect, it } from "vitest";
import { createApi, SYNC_TOKEN } from "./helpers/api";
import { withDatabase } from "./helpers/database";
import { loreRow } from "./helpers/seed";

const AUTHORIZED = { method: "DELETE", headers: { Authorization: `Bearer ${SYNC_TOKEN}` } };

beforeAll(async () => {
	await withDatabase((db) => db.insert(wikisTable).values(loreRow(8, "a:b")));
});

describe("the spellings of one name", () => {
	it("share one cache entry on each route", async () => {
		const { get, kv } = createApi();

		for (const name of ["chang'e", "chang_e"]) {
			await get(`/v1/heroes/${name}/overall`);
			await get(`/v1/heroes/assets/${name}`);
			await get(`/v1/heroes/meta?name=${name}`);
			await get(`/v1/wikis/${name}`);
		}

		expect([...kv.entries.keys()].sort()).toEqual([
			"hero:assets:chang_e",
			"hero:chang_e:overall",
			"v1.0.1:heroes:meta:chang_e:overall",
			"wiki:chang_e",
		]);
	});

	it("are all cleared by a delete of another spelling", async () => {
		const { get, request, kv } = createApi();
		await get("/v1/heroes/chang'e/overall");
		await get("/v1/heroes/assets/chang'e");
		await get("/v1/wikis/chang'e");

		await request("/v1/heroes/chang-e", AUTHORIZED);
		await request("/v1/wikis/Chang%20E", AUTHORIZED);

		expect([...kv.entries.keys()]).toEqual([]);
	});

	it("are cleared by a delete of everything", async () => {
		const { get, request, kv } = createApi();
		await get("/v1/heroes/yi_sun-shin/overall");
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
