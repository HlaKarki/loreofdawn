import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURE_DIR, fixtureFile } from "../lib/fixture-path";
import { routeKey, routeLabel } from "../lib/route-url";
import { API_ROUTES, HEROES, LORES, RANKS } from "../routes";

const labels = API_ROUTES.map(routeLabel);

describe("API_ROUTES", () => {
	it("has a profile route for every hero at every rank", () => {
		for (const hero of HEROES) {
			for (const rank of RANKS) expect(labels).toContain(`/v1/heroes/${hero}/${rank}`);
		}
	});

	it("has the wiki and assets routes for every lore", () => {
		for (const lore of LORES) {
			expect(labels).toContain(`/v1/wikis/${lore}`);
			expect(labels).toContain(`/v1/heroes/assets/${lore}`);
		}
	});

	it("lists every request once", () => {
		expect(new Set(API_ROUTES.map(routeKey)).size).toBe(API_ROUTES.length);
	});

	it("maps routes to files that stay distinct on a case insensitive disk", () => {
		const files = API_ROUTES.map((route) => fixtureFile(route).toLowerCase());
		expect(new Set(files).size).toBe(files.length);
	});

	it("has a committed fixture for every route and no leftover fixture", () => {
		const expected = API_ROUTES.map(fixtureFile).sort();
		const onDisk = readdirSync(FIXTURE_DIR, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) => relative(FIXTURE_DIR, join(entry.parentPath, entry.name)))
			.sort();
		expect(expected.filter((file) => !existsSync(join(FIXTURE_DIR, file)))).toEqual([]);
		expect(onDisk).toEqual(expected);
	});
});
