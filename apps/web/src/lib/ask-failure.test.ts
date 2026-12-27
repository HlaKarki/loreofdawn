import { describe, expect, it } from "vitest";

import { askFailureMessage, UNEXPECTED_FAILURE, UNREACHABLE } from "./ask-failure";
import { outOfCredits, rateLimit } from "./ask-failure.fixtures";
import { resetDateLabel } from "./credits";

const answered = (body: unknown) => new Error(JSON.stringify(body));

describe("askFailureMessage", () => {
	it("says when the credits refill", () => {
		expect(askFailureMessage(answered(outOfCredits))).toBe(
			`${outOfCredits.details} They refill on ${resetDateLabel(outOfCredits.resetAt)}.`,
		);
	});

	it("shows the details of any other code", () => {
		expect(askFailureMessage(answered(rateLimit))).toBe(rateLimit.details);
	});

	// The API deploys on its own, so it can send a code that this build has never seen.
	it("shows the details of a code this build does not know", () => {
		const newer = { ...rateLimit, code: "code_from_a_newer_api" };

		expect(askFailureMessage(answered(newer))).toBe(newer.details);
	});

	it("says the API could not be reached when the request got no answer", () => {
		expect(askFailureMessage(new TypeError("Failed to fetch"))).toBe(UNREACHABLE);
	});

	it.each([
		["a proxy error page", "<html><body>502 Bad Gateway</body></html>"],
		["an empty body", ""],
		["JSON that is not an object", "null"],
		["a body with no code", JSON.stringify({ error: "Hero not found" })],
		["a body with no details", JSON.stringify({ ...rateLimit, details: undefined })],
		["a body with empty details", JSON.stringify({ ...rateLimit, details: "" })],
		["a body with an empty error", JSON.stringify({ ...rateLimit, error: "" })],
		["a credits body with empty details", JSON.stringify({ ...outOfCredits, details: "" })],
		["a body with blank details", JSON.stringify({ ...rateLimit, details: "  " })],
		["a body with a blank error", JSON.stringify({ ...rateLimit, error: "\n\t " })],
		["a credits body with blank details", JSON.stringify({ ...outOfCredits, details: "  " })],
		["a credits body with no reset time", JSON.stringify({ ...outOfCredits, resetAt: undefined })],
	])("does not show %s", (_case, body) => {
		expect(askFailureMessage(new Error(body))).toBe(UNEXPECTED_FAILURE);
	});
});
