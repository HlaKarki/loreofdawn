import { describe, expect, it } from "vitest";
import { quoted } from "./quoted";

describe("quoted", () => {
	it("leaves one pair of marks however the text was stored", () => {
		for (const stored of [
			"What is war?",
			'"What is war?"',
			"“What is war?”",
			' "What is war?"\n',
		]) {
			expect(quoted(stored)).toBe("“What is war?”");
		}
	});

	it("keeps a quotation that only ends the text", () => {
		expect(quoted('He heard a cry: "Dad!"')).toBe('“He heard a cry: "Dad!"”');
	});
});
