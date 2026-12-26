import { afterEach, beforeAll, beforeEach, expect, vi } from "vitest";
import { resetDatabase } from "./helpers/database";
import { cacheStorage } from "./helpers/memory-cache";
import { network } from "./helpers/network";

// Some SDKs bind `fetch` when they load, so this has to run before any test file imports the app.
vi.stubGlobal("fetch", network.fetch);
vi.stubGlobal("caches", cacheStorage);

beforeAll(resetDatabase);

beforeEach(() => {
	network.reset();
	cacheStorage.clear();
});

afterEach(() => {
	expect(network.unexpected).toEqual([]);
});
