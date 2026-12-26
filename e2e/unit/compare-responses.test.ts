import { describe, expect, it } from "vitest";
import { compareResponses } from "../lib/compare-responses";
import { diffJson, MISSING } from "../lib/diff-json";

const ok = (value: unknown) => ({ status: 200, body: JSON.stringify(value) });

describe("diffJson", () => {
	it("ignores object key order", () => {
		expect(diffJson({ a: 1, b: [2] }, { b: [2], a: 1 })).toEqual([]);
	});

	it("reports the path of a nested change", () => {
		expect(diffJson({ data: [{ name: "Edith" }] }, { data: [{ name: "Miya" }] })).toEqual([
			{ path: "$.data[0].name", a: "Edith", b: "Miya" },
		]);
	});

	it("tells a missing key from a null value", () => {
		expect(diffJson({ tagline: null }, {})).toEqual([{ path: "$.tagline", a: null, b: MISSING }]);
	});

	it("reports extra array items", () => {
		expect(diffJson([1], [1, 2])).toEqual([{ path: "$[1]", a: MISSING, b: 2 }]);
	});

	it("does not treat an array and an object as equal", () => {
		expect(diffJson([], {})).toHaveLength(1);
	});

	it("treats array order as a difference", () => {
		expect(diffJson([1, 2], [2, 1])).toHaveLength(2);
	});
});

describe("compareResponses", () => {
	it("reports a status change even when the bodies match", () => {
		const differences = compareResponses(ok({}), { status: 500, body: "{}" });
		expect(differences).toEqual([{ path: "status", a: 200, b: 500 }]);
	});

	it("skips only the ignored keys", () => {
		const a = ok({ status: "ok", timestamp: "1" });
		const b = ok({ status: "down", timestamp: "2" });
		expect(compareResponses(a, b, ["timestamp"])).toEqual([
			{ path: "$.status", a: "ok", b: "down" },
		]);
	});

	it("compares bodies that are not JSON as text", () => {
		const a = { status: 200, body: "<html>a</html>" };
		const b = { status: 200, body: "<html>b</html>" };
		expect(compareResponses(a, a)).toEqual([]);
		expect(compareResponses(a, b)).toHaveLength(1);
	});
});
