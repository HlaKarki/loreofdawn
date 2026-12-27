import { describe, expect, it } from "vitest";
import { createApi, HERO_NOT_FOUND } from "./helpers/api";

describe("GET /v1/wikis/:name for an unknown lore", () => {
	it("returns the 404 an unknown hero returns and caches nothing", async () => {
		const { get, kv } = createApi();

		expect(await get("/v1/wikis/nobody")).toEqual(HERO_NOT_FOUND);
		expect(kv.puts).toEqual([]);
	});
});
