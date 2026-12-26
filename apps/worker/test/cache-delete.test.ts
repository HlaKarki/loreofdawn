import { wikisTable } from "@repo/database";
import { beforeAll, describe, expect, it } from "vitest";
import { createApi, SYNC_TOKEN } from "./helpers/api";
import { withDatabase } from "./helpers/database";
import { loreRow } from "./helpers/seed";

const AUTHORIZED = { method: "DELETE", headers: { Authorization: `Bearer ${SYNC_TOKEN}` } };

beforeAll(async () => {
	await withDatabase((db) => db.insert(wikisTable).values(loreRow(8, "a:b")));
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
