import { describe, expect, it } from "vitest";
import { createApi } from "./helpers/api";
import { LORES } from "./helpers/seed";

describe("GET /v1/wikis/names", () => {
	it("returns the url name of every lore and nothing else", async () => {
		const { get } = createApi();

		expect(await get("/v1/wikis/names")).toEqual({
			status: 200,
			body: LORES.map((lore) => lore.urlName).sort(),
		});
	});

	it("keeps its own cache entry beside the full list", async () => {
		const { get, kv } = createApi();

		await get("/v1/wikis");
		await get("/v1/wikis/names");

		expect(new Set(kv.puts.map((put) => put.key)).size).toBe(2);
	});
});
