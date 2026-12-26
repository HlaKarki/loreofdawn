import { describe, expect, it } from "vitest";
import { resetDateLabel, usagePercent } from "./credits";

describe("usagePercent", () => {
	it.each([
		[50, 50, 0],
		[12, 50, 76],
		[0, 50, 100],
	])("%i of %i credits left is %i percent used", (remaining, total, used) => {
		expect(usagePercent(remaining, total)).toBe(used);
	});

	it("is 0 when the total is 0", () => {
		expect(usagePercent(0, 0)).toBe(0);
	});
});

describe("resetDateLabel", () => {
	it("names the short month and the day", () => {
		expect(resetDateLabel(new Date(2027, 0, 5, 12).getTime())).toBe("Jan 5");
	});
});
