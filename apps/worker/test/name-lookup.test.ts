import { wikisTable } from "@repo/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { foldName } from "../src/services/name-match";
import { DEFAULT_RANK } from "@repo/utils";
import { createApi, HERO_NOT_FOUND } from "./helpers/api";
import { resetDatabase, withDatabase } from "./helpers/database";
import { HEROES, loreRow, LORES } from "./helpers/seed";

const EXTRA_LORES = [
	loreRow(4, "luo_yi"),
	loreRow(5, "yi_sun-shin"),
	loreRow(6, "x.borg"),
	loreRow(7, "lapu-lapu"),
];

beforeAll(async () => {
	await withDatabase((db) => db.insert(wikisTable).values(EXTRA_LORES));
});
afterAll(resetDatabase);

async function lookUp(name: string) {
	const { get } = createApi();
	const encoded = encodeURIComponent(name);
	return {
		detail: await get(`/v1/heroes/${encoded}/${DEFAULT_RANK}`),
		assets: await get(`/v1/heroes/assets/${encoded}`),
		lore: await get(`/v1/wikis/${encoded}`),
		meta: await get(`/v1/heroes/meta?name=${encoded}`),
	};
}

describe("looking up one hero or lore by name", () => {
	it.each([
		["hero", HEROES.map((hero) => hero.urlName)],
		["lore", [...LORES, ...EXTRA_LORES].map((lore) => lore.urlName)],
	])("has one folded name for each seeded %s", (_kind, urlNames) => {
		expect(new Set(urlNames.map(foldName)).size).toBe(urlNames.length);
	});

	it.each(["%", "_", "\\", "ed_th", "e%h", "%dith"])(
		"does not read %s as a pattern",
		async (name) => {
			expect(await lookUp(name)).toEqual({
				detail: HERO_NOT_FOUND,
				assets: HERO_NOT_FOUND,
				lore: HERO_NOT_FOUND,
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
		["chang_e", "chang'e"],
		["Chang E", "chang'e"],
		["chang-e", "chang'e"],
		["yi_sun_shin", "yi_sun-shin"],
		["lapu_lapu", "lapu-lapu"],
		["lapu-lapu", "lapu-lapu"],
		["x_borg", "x.borg"],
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
