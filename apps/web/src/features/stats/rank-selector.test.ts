import { BOARD_DEFAULT_RANK, DEFAULT_RANK, RANKS } from "@repo/utils";
import { describe, expect, it } from "vitest";
import { rankSchema, rankSchemaFor } from "./rank-selector";

describe("rankSchema", () => {
	it.each(
		RANKS.flatMap(({ id, label }) => [id, label, id.toUpperCase()].map((param) => [param, id])),
	)("reads %s as %s", (param, rank) => {
		expect(rankSchema.parse(param)).toBe(rank);
	});

	it.each([undefined, "", "immortal", 1, [DEFAULT_RANK]])(
		"falls back to the board default for %s",
		(param) => {
			expect(rankSchema.parse(param)).toBe(BOARD_DEFAULT_RANK);
		},
	);

	it("reads capitals the same way with another fallback", () => {
		const schema = rankSchemaFor(DEFAULT_RANK);

		expect(schema.parse(BOARD_DEFAULT_RANK.toUpperCase())).toBe(BOARD_DEFAULT_RANK);
		expect(schema.parse("immortal")).toBe(DEFAULT_RANK);
	});
});
