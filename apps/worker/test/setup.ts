import { afterEach, beforeAll, beforeEach, expect, vi } from "vitest";
import { resetDatabase, snapshotDatabase } from "./helpers/database";
import { cacheStorage } from "./helpers/memory-cache";
import { network } from "./helpers/network";

// Some SDKs bind `fetch` when they load, so this has to run before any test file imports the app.
vi.stubGlobal("fetch", network.fetch);
vi.stubGlobal("caches", cacheStorage);

// A file that leaves rows behind has tests that can pass or fail on their order.
beforeAll(async () => {
	await resetDatabase();
	const seeded = await snapshotDatabase();
	return async () => expect(await snapshotDatabase()).toEqual(seeded);
});

beforeEach(() => {
	network.reset();
	cacheStorage.clear();
});

afterEach(() => {
	expect(network.unexpected).toEqual([]);
});
