import { describe, expect, it } from "vitest";
import { RARE_PICK_RATE, TIERS, tierize, type Rates } from "./tierize";

const hero = (name: string, rates: Partial<Rates> = {}): Rates => ({
	name,
	winRate: 0.5,
	banRate: 0,
	pickRate: 0.01,
	...rates,
});

// Hero 0 has the best win rate, so a hero's number is also its place.
const field = (count: number) =>
	Array.from({ length: count }, (_, i) => hero(`Hero ${i}`, { winRate: 0.6 - i * 0.001 }));

const tierOf = (rows: Rates[], name: string) =>
	tierize(rows).find((entry) => entry.hero.name === name)!.tier;

const sizes = (rows: Rates[]) =>
	TIERS.map((tier) => tierize(rows).filter((entry) => entry.tier === tier).length);

describe("tierize", () => {
	it("splits 100 heroes by place into 8, 17, 35, 25 and 15", () => {
		expect(sizes(field(100))).toEqual([8, 17, 35, 25, 15]);
	});

	it("rounds the running total so no hero falls between tiers", () => {
		expect(sizes(field(134))).toEqual([11, 23, 46, 34, 20]);
	});

	it.each([1, 2, 3, 4, 5, 6, 7])("starts the best of %i heroes in S", (count) => {
		expect(tierize(field(count))[0].tier).toBe("S");
	});

	it("keeps a hero under a 50% win rate out of S without promoting another", () => {
		const winners = Array.from({ length: 3 }, (_, i) => hero(`Winner ${i}`, { winRate: 0.6 }));
		const losers = Array.from({ length: 97 }, (_, i) => hero(`Loser ${i}`, { winRate: 0.499 }));

		expect(sizes([...winners, ...losers])).toEqual([3, 22, 35, 25, 15]);
	});

	it("puts a lone losing hero in A", () => {
		expect(tierize([hero("Losing", { winRate: 0.4 })])[0].tier).toBe("A");
	});

	it("lets a hero at exactly 50% into S", () => {
		expect(tierize([hero("Even")])[0].tier).toBe("S");
	});

	it("puts every hero in exactly one tier, best score first", () => {
		const rows = field(134).reverse();
		const names = tierize(rows).map((entry) => entry.hero.name);

		expect(names).toEqual(field(134).map((row) => row.name));
		expect(rows[0].name).toBe("Hero 133");
	});

	it("keeps a losing hero out of S on ban rate alone", () => {
		const banned = hero("Banned", { winRate: 0.499, banRate: 1 });
		const winners = Array.from({ length: 30 }, (_, i) => hero(`Winner ${i}`, { winRate: 0.56 }));
		const others = Array.from({ length: 70 }, (_, i) => hero(`Other ${i}`, { winRate: 0.45 }));

		expect(tierOf([banned, ...winners, ...others], "Banned")).not.toBe("S");
	});

	it("ranks the more banned of two equal heroes first", () => {
		const rows = [hero("Ignored"), hero("Banned", { banRate: 0.4 })];

		expect(tierize(rows)[0].hero.name).toBe("Banned");
	});

	it("ranks the more picked of two equal heroes first", () => {
		const rows = [hero("Ignored"), hero("Popular", { pickRate: 0.03 })];

		expect(tierize(rows)[0].hero.name).toBe("Popular");
	});

	it("moves a rarely picked hero from S to A without promoting another", () => {
		const rows = field(100);
		rows[0] = hero("Hero 0", { winRate: 0.7, pickRate: RARE_PICK_RATE - 0.0001 });
		const [first] = tierize(rows);

		expect(first).toMatchObject({ tier: "A", rare: true });
		expect(sizes(rows)).toEqual([7, 18, 35, 25, 15]);
	});

	it("marks a rarely picked hero in a lower tier and leaves it there", () => {
		const rows = field(100);
		rows[99].pickRate = 0;

		expect(tierize(rows).at(-1)).toMatchObject({ tier: "D", rare: true });
	});

	it("does not mark a hero at exactly the pick rate floor", () => {
		expect(tierize([hero("Edge", { pickRate: RARE_PICK_RATE })])[0].rare).toBe(false);
	});

	it("does not mark a hero whose low pick rate comes from heavy bans", () => {
		const banned = hero("Banned", { winRate: 0.557, banRate: 0.74, pickRate: 0.0029 });

		expect(tierize([banned])[0]).toMatchObject({ tier: "S", rare: false });
	});

	it("still marks a heavily banned hero that is seldom picked when open", () => {
		const banned = hero("Banned", { banRate: 0.74, pickRate: RARE_PICK_RATE * 0.2 });

		expect(tierize([banned])[0].rare).toBe(true);
	});

	it("orders equal scores by name", () => {
		expect(tierize([hero("Zhask"), hero("Aamon")]).map((entry) => entry.hero.name)).toEqual([
			"Aamon",
			"Zhask",
		]);
	});

	it("returns nothing for no heroes", () => {
		expect(tierize([])).toEqual([]);
	});
});
