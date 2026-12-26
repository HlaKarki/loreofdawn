import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { FIXTURE_DIR } from "../lib/fixture-path";
import { createFixtureServer } from "../lib/fixture-server";

const server = createFixtureServer(FIXTURE_DIR);
let base = "";

const get = (path: string) => fetch(`${base}${path}`, { signal: AbortSignal.timeout(2000) });
const list = async (path: string) => (await (await get(path)).json()) as string[];

beforeAll(async () => {
	vi.spyOn(console, "error").mockImplementation(() => {});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

beforeEach(async () => {
	await get("/__reset");
	await get("/__unmatched");
});

afterAll(() => {
	server.closeAllConnections();
	server.close();
});

describe("fixture server", () => {
	it("logs the label of every fixture it serves", async () => {
		await get("/v1/wikis");
		await get("/v1/heroes?limit=200&include=meta");
		await get("/v1/wikis");
		await get("/v1/nothing");
		expect(await list("/__served")).toEqual([
			"/v1/wikis",
			"/v1/heroes?include=meta&limit=200",
			"/v1/wikis",
		]);
	});

	it("forgets the log on reset", async () => {
		await get("/v1/wikis");
		await get("/__reset");
		expect(await list("/__served")).toEqual([]);
	});

	it("answers a malformed URL with an unmatched 404 and stays up", async () => {
		expect((await get("/v1/%zz")).status).toBe(404);
		expect(await list("/__unmatched")).toEqual(["GET /v1/%zz"]);
		expect((await get("/v1/wikis")).status).toBe(200);
	});

	it("records a request with no fixture as a 404", async () => {
		expect((await get("/v1/nothing")).status).toBe(404);
		expect(await list("/__unmatched")).toEqual(["GET /v1/nothing"]);
	});
});
