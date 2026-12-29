import { describe, expect, it } from "vitest";
import { rankSchema, rankSchemaFor } from "./rank-selector";

describe("rankSchema", () => {
	it.each([
		["overall", "overall"],
		["Overall", "overall"],
		["OVERALL", "overall"],
		["Glory", "glory"],
	])("reads %s as %s", (param, rank) => {
		expect(rankSchema.parse(param)).toBe(rank);
	});

	it.each([undefined, "", "mythic", 1, ["overall"]])("falls back to glory for %s", (param) => {
		expect(rankSchema.parse(param)).toBe("glory");
	});

	it("reads capitals the same way with another fallback", () => {
		const schema = rankSchemaFor("overall");

		expect(schema.parse("GLORY")).toBe("glory");
		expect(schema.parse("mythic")).toBe("overall");
	});
});
