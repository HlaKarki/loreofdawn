import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pickFeaturedLores, pickLoreOfTheDay } from "./featured-lores";

type Lore = { urlName: string; metadata: { epicnessScore: number } };

const committed = JSON.parse(
	readFileSync(new URL("../../../../../e2e/fixtures/api/v1/wikis.json", import.meta.url), "utf8"),
) as Lore[];

const lore = (urlName: string, epicnessScore: number): Lore => ({
	urlName,
	metadata: { epicnessScore },
});

const names = (lores: Lore[]) => lores.map((entry) => entry.urlName);

const days = committed.map((_, day) => day);

describe("pickLoreOfTheDay", () => {
	it("walks the list by day number and wraps around", () => {
		expect(pickLoreOfTheDay(committed, 0)).toBe(committed[0]);
		expect(pickLoreOfTheDay(committed, committed.length + 3)).toBe(committed[3]);
		expect(pickLoreOfTheDay([], 7)).toBeNull();
	});
});

describe("pickFeaturedLores", () => {
	it("returns 5 unique lores on every day, led by the 3 most epic", () => {
		for (const day of days) {
			const today = committed[day].urlName;
			const picks = pickFeaturedLores(committed, day);
			const epic = committed
				.filter((entry) => entry.urlName !== today)
				.sort((a, b) => b.metadata.epicnessScore - a.metadata.epicnessScore)
				.slice(0, 3);

			expect(new Set(names(picks)).size, `day ${day}`).toBe(5);
			expect(names(picks), `day ${day}`).not.toContain(today);
			expect(names(picks).slice(0, 3), `day ${day}`).toEqual(names(epic));
		}
	});

	it("fills the last 2 places from the day offset when both are free", () => {
		const free = days.filter((day) => {
			const taken = names(pickFeaturedLores(committed, day).slice(0, 3));
			return [3, 4].every(
				(offset) => !taken.includes(committed[(day + offset) % committed.length].urlName),
			);
		});

		expect(free.length).toBeGreaterThan(0);
		for (const day of free) {
			expect(names(pickFeaturedLores(committed, day).slice(3)), `day ${day}`).toEqual(
				[3, 4].map((offset) => committed[(day + offset) % committed.length].urlName),
			);
		}
	});

	it("stops and never repeats a lore when the list has duplicate names", () => {
		const list = [
			lore("a", 9),
			lore("a", 9),
			lore("b", 8),
			lore("c", 7),
			lore("d", 6),
			lore("d", 6),
			lore("e", 5),
			lore("f", 4),
		];

		for (const day of list.map((_, index) => index)) {
			const picks = names(pickFeaturedLores(list, day));
			expect(new Set(picks).size, `day ${day}`).toBe(picks.length);
			expect(picks, `day ${day}`).toHaveLength(5);
			expect(picks, `day ${day}`).not.toContain(list[day].urlName);
		}
		expect(names(pickFeaturedLores([lore("a", 1), lore("a", 1), lore("b", 2)], 0))).toEqual(["b"]);
	});

	it("returns every other lore when the list is short", () => {
		const four = [lore("a", 1), lore("b", 4), lore("c", 2), lore("d", 3)];

		expect(pickFeaturedLores([], 5)).toEqual([]);
		expect(pickFeaturedLores([lore("a", 1)], 5)).toEqual([]);
		expect(names(pickFeaturedLores(four, 0))).toEqual(["b", "d", "c"]);
		expect(names(pickFeaturedLores(four, 1))).toEqual(["d", "c", "a"]);
	});
});
