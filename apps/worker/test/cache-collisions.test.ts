import { describe, expect, it } from "vitest";
import { buildCacheKey } from "../src/middleware/cache";
import { createApi } from "./helpers/api";
import { HEROES, listRow } from "./helpers/seed";

describe("request values in cache keys", () => {
	it("cannot poison the meta entry of a real rank with a fragment", async () => {
		const { get } = createApi();

		await get("/v1/heroes/meta?name=all&rank=overall%23x");

		const { body } = await get("/v1/heroes/meta?name=all&rank=overall");
		expect(body).toHaveLength(HEROES.length);
	});

	it("cannot overwrite the hero list with a path traversal", async () => {
		const { get } = createApi();

		await get("/v1/heroes/stats_by_role?rank=x%2F..%2Fheroes%3Alist%3Aall");

		const { body } = await get("/v1/heroes/list");
		expect(body).toEqual(expect.arrayContaining(HEROES.map(listRow)));
	});

	it("keep two requests apart when a colon moves between the name and the rank", async () => {
		const { get, kv } = createApi();

		await get("/v1/heroes/meta?name=a%3Ab&rank=c");
		await get("/v1/heroes/meta?name=a&rank=b%3Ac");

		expect(new Set(kv.puts.map((put) => put.key)).size).toBe(2);
	});

	it("do not let a hero detail path read a cached assets body", async () => {
		const { get } = createApi();

		expect((await get("/v1/heroes/assets/edith")).status).toBe(200);

		expect((await get("/v1/heroes/ASSETS/edith")).status).toBe(404);
	});

	it("keeps a colon apart from the literal text of its escape", () => {
		expect(buildCacheKey`hero:${"a:b"}`).not.toBe(buildCacheKey`hero:${"a%3Ab"}`);
	});
});
