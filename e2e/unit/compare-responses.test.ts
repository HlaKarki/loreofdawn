import { describe, expect, it } from "vitest";
import { compareRoute } from "../lib/compare-responses";
import { diffJson, MISSING } from "../lib/diff-json";
import { DEFAULT_RANK } from "../../packages/utils/src/ranks";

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

	it("reports a key that only the second side has", () => {
		expect(diffJson({}, { tagline: null })).toEqual([{ path: "$.tagline", a: MISSING, b: null }]);
	});

	it("tells a number from the same digits in a string", () => {
		expect(diffJson({ heroCount: 1 }, { heroCount: "1" })).toEqual([
			{ path: "$.heroCount", a: 1, b: "1" },
		]);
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

describe("compareRoute", () => {
	const route = { path: "/v1/wikis" };
	const missing = { path: `/v1/heroes/nobody/${DEFAULT_RANK}`, status: 404 };
	const broken = { status: 500, body: '{"error":"boom"}' };
	const notFound = { status: 404, body: '{"error":"Hero not found"}' };

	it("reports a status change even when the bodies match", () => {
		const differences = compareRoute(route, ok({}), { status: 500, body: "{}" });
		expect(differences).toEqual([{ path: "status (expected 200)", a: 200, b: 500 }]);
	});

	it("differs when both sides fail the same way", () => {
		expect(compareRoute(route, broken, broken)).toEqual([
			{ path: "status (expected 200)", a: 500, b: 500 },
		]);
	});

	it("matches when both sides return the expected error status", () => {
		expect(compareRoute(missing, notFound, notFound)).toEqual([]);
	});

	it("differs when both sides succeed where an error is expected", () => {
		expect(compareRoute(missing, ok({}), ok({}))).toEqual([
			{ path: "status (expected 404)", a: 200, b: 200 },
		]);
	});

	it("skips only the ignored keys", () => {
		const a = ok({ status: "ok", timestamp: "1" });
		const b = ok({ status: "down", timestamp: "2" });
		expect(compareRoute({ path: "/", ignoreKeys: ["timestamp"] }, a, b)).toEqual([
			{ path: "$.status", a: "ok", b: "down" },
		]);
	});

	it("tells a JSON string from the same plain text", () => {
		const json = { status: 200, body: '"hello"' };
		const text = { status: 200, body: "hello" };
		expect(compareRoute(route, json, text)).toEqual([{ path: "body", a: '"hello"', b: "hello" }]);
	});

	it("compares bodies that are not JSON as text", () => {
		const a = { status: 200, body: "<html>a</html>" };
		const b = { status: 200, body: "<html>b</html>" };
		expect(compareRoute(route, a, a)).toEqual([]);
		expect(compareRoute(route, a, b)).toHaveLength(1);
	});
});
