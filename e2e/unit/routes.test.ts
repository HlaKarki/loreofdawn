import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURE_DIR, fixtureFile } from "../lib/fixture-path";
import { routeKey, routeLabel } from "../lib/route-url";
import { API_ROUTES } from "../routes";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK } from "../../packages/utils/src/ranks";

const labels = API_ROUTES.map(routeLabel);

describe("API_ROUTES", () => {
	it(`has every list route for the ${BOARD_DEFAULT_RANK} rank`, () => {
		const lists = labels.filter(
			(label) => label.includes(`rank=${BOARD_DEFAULT_RANK}`) && !/name=(?!all&)/.test(label),
		);
		expect(lists.sort()).toEqual([
			`/v1/heroes/matchups?rank=${BOARD_DEFAULT_RANK}`,
			`/v1/heroes/meta?name=all&rank=${BOARD_DEFAULT_RANK}`,
			`/v1/heroes/quadrant_data?rank=${BOARD_DEFAULT_RANK}`,
			`/v1/heroes/stats_by_role?rank=${BOARD_DEFAULT_RANK}`,
			`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`,
			`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-win_rate,pick_rate`,
			`/v1/heroes?include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-ban_rate,-win_rate,-pick_rate`,
			`/v1/heroes?include=meta&limit=500&rank=${BOARD_DEFAULT_RANK}`,
		]);
	});

	it("has every route for one hero", () => {
		expect(labels.filter((label) => label.includes("edith")).sort()).toEqual([
			"/v1/heroes/assets/edith",
			`/v1/heroes/edith/${BOARD_DEFAULT_RANK}`,
			`/v1/heroes/edith/${DEFAULT_RANK}`,
			`/v1/heroes/meta?name=edith&rank=${BOARD_DEFAULT_RANK}`,
			`/v1/heroes/meta?name=edith&rank=${DEFAULT_RANK}`,
			"/v1/heroes?include=matchups,graph&name=edith",
			"/v1/wikis/edith",
		]);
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
