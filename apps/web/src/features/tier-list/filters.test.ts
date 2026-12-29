import { describe, expect, it } from "vitest";
import { filterOptions, selectedFilter } from "./filters";

const options = filterOptions(["tank", "Marksman", "Exp Lane"]);

describe("selectedFilter", () => {
	it.each([
		["Tank", "tank"],
		["MARKSMAN", "marksman"],
		["Exp Lane", "exp_lane"],
		["exp_lane", "exp_lane"],
	])("reads %s from the URL as %s", (param, value) => {
		expect(selectedFilter(options, param)).toBe(value);
	});

	it.each([undefined, "", "healer", 1])("selects nothing for %s", (param) => {
		expect(selectedFilter(options, param)).toBeUndefined();
	});
});
