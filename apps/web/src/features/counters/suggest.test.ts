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

	it("averages a pair found both ways", () => {
		const rows = [
			hero(1, "Enemy", { beatenBy: { 2: -0.04 } }),
			hero(2, "Counter", { beats: { 1: 0.02 } }),
		];

		expect(suggest(rows, [1])[0].against[0]).toBeCloseTo(0.03, 10);
	});

	it("reads neither the enemy's worst_counter nor the candidate's best_counter", () => {
		const rows = [
			hero(1, "Enemy", { beats: { 2: 0.05 } }),
			hero(2, "Beaten", { beatenBy: { 1: -0.05 } }),
		];

		expect(suggest(rows, [1])).toEqual([]);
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
