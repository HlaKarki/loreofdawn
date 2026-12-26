import { describe, expect, it } from "vitest";
import { createApi } from "./helpers/api";

describe("GET /v1/wikis/:name for an unknown lore", () => {
	it("returns the 404 an unknown hero returns and caches nothing", async () => {
		const { get, kv } = createApi();

		expect(await get("/v1/wikis/nobody")).toEqual({
			status: 404,
			body: { error: "Hero not found" },
		});
		expect(kv.puts).toEqual([]);
	});
});
