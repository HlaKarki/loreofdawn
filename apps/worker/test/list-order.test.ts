import { describe, expect, it } from "vitest";
import { createApi } from "./helpers/api";
import { HEROES, LORES, RANKS } from "./helpers/seed";

// The seed inserts heroes and lores out of order, so these pass only if the query sorts.
const byId = [...HEROES].sort((a, b) => a.id - b.id);
const ids = byId.map((hero) => hero.id);

async function rows<Row>(path: string) {
	const { get } = createApi();
	const { status, body } = await get(path);
	expect(status).toBe(200);
	return body as Row[];
}

describe("list order", () => {
	it.each(RANKS)("orders the %s hero table by hero id", async (rank) => {
		const table = await rows<{ profile: { id: number } }>(`/v1/heroes/table?rank=${rank}`);

		expect(table.map((row) => row.profile.id)).toEqual(ids);
	});

	it.each(RANKS)("orders the %s quadrant data by hero id", async (rank) => {
		const points = await rows<{ name: string }>(`/v1/heroes/quadrant_data?rank=${rank}`);

		expect(points.map((point) => point.name)).toEqual(byId.map((hero) => hero.name));
	});

	it.each(RANKS)("orders the %s meta list by hero id", async (rank) => {
		const metas = await rows<{ id: number }>(`/v1/heroes/meta?name=all&rank=${rank}`);

		expect(metas.map((meta) => meta.id)).toEqual(ids);
	});

	it("orders the hero list by hero id", async () => {
		const heroes = await rows<{ id: number }>("/v1/heroes/list");

		expect(heroes.map((hero) => hero.id)).toEqual(ids);
	});

	it.each(RANKS)("orders the %s role stats by role", async (rank) => {
		const { get } = createApi();

		const { body } = await get(`/v1/heroes/stats_by_role?rank=${rank}`);

		expect((body as { data: { role: string }[] }).data.map((row) => row.role)).toEqual(
			[...new Set(HEROES.flatMap((hero) => hero.roles))].sort(),
		);
	});

	it("orders heroes by name when no sort is given", async () => {
		const heroes = await rows<{ profile: { name: string } }>("/v1/heroes");

		expect(heroes.map((hero) => hero.profile.name)).toEqual([
			"Chang'e",
			"Edith",
			"Lapu-Lapu",
			"Luo Yi",
			"Popol and Kupa",
			"X.Borg",
			"Yi Sun-shin",
		]);
	});

	it("orders the lore list by hero", async () => {
		const lores = await rows<{ hero: string }>("/v1/wikis");

		expect(lores.map((lore) => lore.hero)).toEqual(LORES.map((lore) => lore.hero).sort());
	});
});
