import { describe, expect, it } from "vitest";
import { buildCacheKey } from "../src/middleware/cache";
import { DEFAULT_RANK } from "@repo/utils";
import { createApi } from "./helpers/api";
import { HEROES, listRow } from "./helpers/seed";

describe("request values in cache keys", () => {
	it("cannot poison the meta entry of a real rank with a fragment", async () => {
		const { get } = createApi();

		await get(`/v1/heroes/meta?name=all&rank=${DEFAULT_RANK}%23x`);

		const { body } = await get(`/v1/heroes/meta?name=all&rank=${DEFAULT_RANK}`);
		expect(body).toHaveLength(HEROES.length);
	});

	it("cannot overwrite the hero list with a path traversal", async () => {
		const { get } = createApi();

		await get("/v1/heroes/stats_by_role?rank=x%2F..%2Fheroes%3Alist%3Aall");

		const { body } = await get("/v1/heroes/list");
		expect(body).toEqual(expect.arrayContaining(HEROES.map(listRow)));
	});

	it("do not let a hero detail path read a cached assets body", async () => {
		const { get } = createApi();

		expect((await get("/v1/heroes/assets/edith")).status).toBe(200);

		expect((await get("/v1/heroes/ASSETS/edith")).status).toBe(404);
	});
});

describe("buildCacheKey", () => {
	it("keeps a colon inside the value that holds it", () => {
		expect(buildCacheKey`${"a:b"}:${"c"}`).not.toBe(buildCacheKey`${"a"}:${"b:c"}`);
	});

	it("keeps a colon apart from the literal text of its escape", () => {
		expect(buildCacheKey`${"a%3Ab"}`).not.toBe(buildCacheKey`${"a:b"}`);
	});
});
