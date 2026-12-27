import { describe, expect, it } from "vitest";
import { sameBytes } from "../src/middleware/syncToken";

const bytes = (...values: number[]) => new Uint8Array(values);
const BASE = bytes(1, 2, 3, 4, 5);

describe("sameBytes", () => {
	it("accepts the same bytes", () => {
		expect(sameBytes(BASE, bytes(1, 2, 3, 4, 5))).toBe(true);
	});

	it.each([
		["first byte", bytes(9, 2, 3, 4, 5)],
		["middle byte", bytes(1, 2, 9, 4, 5)],
		["last byte", bytes(1, 2, 3, 4, 9)],
		["shorter length", bytes(1, 2, 3, 4)],
		["longer length with a zero", bytes(1, 2, 3, 4, 5, 0)],
	])("rejects a different %s from either side", (_case, other) => {
		expect(sameBytes(BASE, other)).toBe(false);
		expect(sameBytes(other, BASE)).toBe(false);
	});
});
