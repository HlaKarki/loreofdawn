import { afterEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
	vi.stubEnv("VITE_SERVER_URL", "https://api.test");
	vi.stubEnv("VITE_CLERK_PUBLISHABLE_KEY", "pk_test_fake");
});

import { fetchHeroNames, fetchLoreNames } from "./lore-names";

const answer = (fetch: () => Promise<Response>) => vi.stubGlobal("fetch", vi.fn(fetch));

describe("the name lookups", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("return the names", async () => {
		answer(async () => Response.json(["edith"]));
		expect(await fetchLoreNames()).toEqual(["edith"]);

		answer(async () => Response.json([{ url_name: "sora", id: 1 }]));
		expect(await fetchHeroNames()).toEqual(["sora"]);
	});

	it.each([
		["a 404", async () => Response.json({ error: "Hero not found" }, { status: 404 })],
		["no connection", async () => Promise.reject(new TypeError("Failed to fetch"))],
		["a body that is not a list", async () => Response.json({ error: "nope" })],
		["a body that is not JSON", async () => new Response("<html>")],
	])("answer unknown after %s", async (_name, fetch) => {
		answer(fetch);

		expect(await fetchLoreNames()).toBeNull();
		expect(await fetchHeroNames()).toBeNull();
	});
});
