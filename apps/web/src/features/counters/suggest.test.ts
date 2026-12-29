import type { MlCounterEntry, MlHeroCounters } from "@repo/database";
import { describe, expect, it } from "vitest";
import { suggest } from "./suggest";

const entries = (changes: Record<number, number>): MlCounterEntry[] =>
	Object.entries(changes).map(([id, increase_win_rate]) => ({
		id: Number(id),
		increase_win_rate,
	}));

// `beatenBy` is the hero's `best_counter` and `beats` is its `worst_counter`.
const hero = (
	id: number,
	name: string,
	{ beatenBy = {}, beats = {} }: Partial<Record<"beatenBy" | "beats", Record<number, number>>> = {},
): MlHeroCounters => ({
	id,
	name,
	updatedAt: 0,
	best_counter: entries(beatenBy),
	worst_counter: entries(beats),
});

const names = (rows: MlHeroCounters[], enemies: number[]) =>
	suggest(rows, enemies).map((suggestion) => suggestion.name);

describe("suggest", () => {
	it("flips the sign of a number in the enemy's best_counter", () => {
		const rows = [hero(1, "Enemy", { beatenBy: { 2: -0.04 } }), hero(2, "Counter")];

		expect(suggest(rows, [1])).toEqual([
			{ id: 2, name: "Counter", total: 0.04, known: 1, against: [0.04] },
		]);
	});

	it("takes a number in the candidate's worst_counter as it is", () => {
		const rows = [hero(1, "Enemy"), hero(2, "Counter", { beats: { 1: 0.03 } })];

		expect(suggest(rows, [1])).toEqual([
			{ id: 2, name: "Counter", total: 0.03, known: 1, against: [0.03] },
		]);
	});

	it("flips the sign of a number in the enemy's worst_counter", () => {
		const rows = [
			hero(1, "Winner", { beatenBy: { 3: -0.05 } }),
			hero(2, "Loser", { beats: { 3: 0.02 } }),
			hero(3, "Counter"),
		];

		expect(suggest(rows, [1, 2])[0].against).toEqual([0.05, -0.02]);
	});

	it("takes a number in the candidate's best_counter as it is", () => {
		const rows = [
			hero(1, "Winner", { beatenBy: { 3: -0.05 } }),
			hero(2, "Loser"),
			hero(3, "Counter", { beatenBy: { 2: -0.02 } }),
		];
		const [counter] = suggest(rows, [1, 2]);

		expect(counter).toMatchObject({ name: "Counter", known: 2, against: [0.05, -0.02] });
		expect(counter.total).toBeCloseTo(0.03, 10);
	});

	it.each([
		["the two wins", { 2: -0.04 }, {}, {}, { 1: 0.02 }, 0.03],
		["the two losses", {}, { 2: 0.04 }, { 1: -0.02 }, {}, -0.03],
		["all four", { 2: -0.04 }, { 2: 0.01 }, { 1: -0.03 }, { 1: 0.02 }, 0.005],
	])("averages a pair found in %s", (_ways, enemyBest, enemyWorst, ownBest, ownWorst, change) => {
		// The second enemy keeps the candidate ahead, so a losing average is still listed.
		const rows = [
			hero(1, "Enemy", { beatenBy: enemyBest, beats: enemyWorst }),
			hero(2, "Candidate", { beatenBy: ownBest, beats: ownWorst }),
			hero(3, "Other", { beatenBy: { 2: -0.1 } }),
		];

		expect(suggest(rows, [1, 3])[0].against[0]).toBeCloseTo(change, 10);
	});

	it.each([
		["behind", 0.02, 0.03],
		["even", 0.03, 0.03],
		["ahead by less than shows", 0.0304, 0.03],
	])("leaves out a hero who is %s overall", (_state, gain, loss) => {
		const rows = [
			hero(1, "First", { beatenBy: { 3: -gain } }),
			hero(2, "Second", { beats: { 3: loss } }),
			hero(3, "Candidate"),
		];

		expect(suggest(rows, [1, 2])).toEqual([]);
	});

	it("adds the numbers and leaves a missing pair as null in the enemy's place", () => {
		const rows = [
			hero(1, "First", { beatenBy: { 4: -0.01, 5: -0.02 } }),
			hero(2, "Second"),
			hero(3, "Third", { beatenBy: { 4: -0.03 } }),
			hero(4, "Both"),
			hero(5, "One"),
		];
		const [both, one] = suggest(rows, [3, 2, 1]);

		expect(both).toMatchObject({ name: "Both", known: 2, against: [0.03, null, 0.01] });
		expect(both.total).toBeCloseTo(0.04, 10);
		expect(one).toMatchObject({ name: "One", known: 1, against: [null, null, 0.02] });
	});

	it("never suggests a picked enemy", () => {
		const rows = [
			hero(1, "First", { beatenBy: { 2: -0.04, 3: -0.01 } }),
			hero(2, "Second"),
			hero(3, "Third"),
		];

		expect(names(rows, [1, 2])).toEqual(["Third"]);
	});

	it("sorts by total", () => {
		const rows = [
			hero(1, "Enemy", { beatenBy: { 2: -0.01, 3: -0.03 } }),
			hero(2, "Aamon"),
			hero(3, "Zhask"),
		];

		expect(names(rows, [1])).toEqual(["Zhask", "Aamon"]);
	});

	it("puts the hero with data against more enemies first on an equal total", () => {
		const rows = [
			hero(1, "First", { beatenBy: { 4: -0.1, 5: -0.2 } }),
			hero(2, "Second", { beatenBy: { 4: -0.2, 5: -0.05 } }),
			hero(3, "Third", { beatenBy: { 5: -0.05 } }),
			// 0.1 + 0.2 is a hair over 0.2 + 0.05 + 0.05 in floating point.
			hero(4, "Aamon"),
			hero(5, "Zhask"),
		];

		expect(names(rows, [1, 2, 3])).toEqual(["Zhask", "Aamon"]);
	});

	it("orders equal totals with equal data by name", () => {
		const rows = [
			hero(1, "Enemy", { beatenBy: { 2: -0.02, 3: -0.02 } }),
			hero(2, "Zhask"),
			hero(3, "Aamon"),
		];

		expect(names(rows, [1])).toEqual(["Aamon", "Zhask"]);
	});

	it("suggests nothing without enemies", () => {
		expect(suggest([hero(1, "Enemy", { beatenBy: { 2: -0.02 } }), hero(2, "Other")], [])).toEqual(
			[],
		);
	});
});
