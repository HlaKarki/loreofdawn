import { RANKS } from "@repo/utils";
import { describe, expect, it } from "vitest";
import { tidyLabel } from "./utils";

describe("tidyLabel", () => {
	it.each([
		["yi_sun-shin", "Yi Sun-Shin"],
		["Yi Sun-shin", "Yi Sun-Shin"],
		["chang'e", "Chang'e"],
		["Chang'e", "Chang'e"],
		["x.borg", "X.borg"],
		["X.Borg", "X.borg"],
		["popol_and_kupa", "Popol and Kupa"],
		["luo_yi", "Luo Yi"],
		["lapu-lapu", "Lapu-Lapu"],
	])("writes the hero name %s as %s", (input, label) => {
		expect(tidyLabel(input)).toBe(label);
	});

	it.each([
		["tank", "Tank"],
		["Assassin", "Assassin"],
		["Exp Lane", "Exp Lane"],
		["gold lane", "Gold Lane"],
		["mid_lane", "Mid Lane"],
		["jungle", "Jungle"],
		...RANKS.map(({ id, label }): [string, string] => [id, label]),
	])("writes the role, lane or rank %s as %s", (input, label) => {
		expect(tidyLabel(input)).toBe(label);
	});

	it.each([
		["mlbb ai api id", "MLBB AI API ID"],
		["XL", "XL"],
		["the end of the", "The End of The"],
		["  too   many__spaces ", "Too Many Spaces"],
		["", ""],
		["   ", ""],
	])("keeps the casing rules for %j", (input, label) => {
		expect(tidyLabel(input)).toBe(label);
	});
});
