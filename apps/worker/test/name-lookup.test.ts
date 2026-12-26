import { wikisTable } from "@repo/database";
import { beforeAll, describe, expect, it } from "vitest";
import { createApi } from "./helpers/api";
import { withDatabase } from "./helpers/database";
import { loreRow } from "./helpers/seed";

const NOT_FOUND = { status: 404, body: { error: "Hero not found" } };

beforeAll(async () => {
	await withDatabase((db) =>
		db
			.insert(wikisTable)
			.values([loreRow(4, "luo_yi"), loreRow(5, "yi_sun-shin"), loreRow(6, "x.borg")]),
	);
});

async function lookUp(name: string) {
	const { get } = createApi();
	const encoded = encodeURIComponent(name);
	return {
		detail: await get(`/v1/heroes/${encoded}/overall`),
		assets: await get(`/v1/heroes/assets/${encoded}`),
		lore: await get(`/v1/wikis/${encoded}`),
		meta: await get(`/v1/heroes/meta?name=${encoded}`),
	};
}

describe("looking up one hero or lore by name", () => {
	it.each(["%", "_", "\\", "ed_th", "e%h", "%dith", "chang_e", "x_borg"])(
		"does not read %s as a pattern",
		async (name) => {
			expect(await lookUp(name)).toEqual({
				detail: NOT_FOUND,
				assets: NOT_FOUND,
				lore: NOT_FOUND,
				meta: { status: 200, body: [] },
			});
		},
	);

	it.each([
		["edith", "edith"],
		["EDITH", "edith"],
		["chang'e", "chang'e"],
		["Chang'e", "chang'e"],
		["yi_sun-shin", "yi_sun-shin"],
		["Yi Sun-shin", "yi_sun-shin"],
		["x.borg", "x.borg"],
		["X.Borg", "x.borg"],
		["popol_and_kupa", "popol_and_kupa"],
		["Popol and Kupa", "popol_and_kupa"],
		["luo_yi", "luo_yi"],
		["Luo Yi", "luo_yi"],
	])("finds %s", async (name, urlName) => {
		const { detail, assets, lore, meta } = await lookUp(name);

		expect(detail).toMatchObject({ status: 200, body: { profile: { url_name: urlName } } });
		expect(assets).toMatchObject({ status: 200, body: { images: expect.any(Object) } });
		expect(lore).toMatchObject({ status: 200, body: { urlName } });
		expect(meta).toMatchObject({ status: 200, body: [{ url_name: urlName }] });
	});
});

async function search(name: string) {
	const { get } = createApi();
	const { status, body } = await get(`/v1/heroes?name=${encodeURIComponent(name)}`);
	expect(status).toBe(200);
	return (body as { profile: { name: string } }[]).map((row) => row.profile.name);
}

describe("GET /v1/heroes?name=", () => {
	it.each([
		["%", []],
		["\\", []],
		["ed_th", []],
		["e%h", []],
		["_", ["Luo Yi", "Popol and Kupa", "Yi Sun-shin"]],
	])("searches for %s as plain text", async (name, found) => {
		expect(await search(name)).toEqual(found);
	});

	it.each([
		["dit", ["Edith"]],
		["luo_yi", ["Luo Yi"]],
		["Luo Yi", ["Luo Yi"]],
		["popol_and", ["Popol and Kupa"]],
		["sun-shin", ["Yi Sun-shin"]],
	])("still finds part of a name from %s", async (name, found) => {
		expect(await search(name)).toEqual(found);
	});
});
