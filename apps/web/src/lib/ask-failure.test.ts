import type { ApiErrorBody } from "@repo/database";
import { describe, expect, it } from "vitest";

import { askFailureMessage, UNEXPECTED_FAILURE, UNREACHABLE } from "./ask-failure";
import { outOfCredits } from "./ask-failure.fixtures";
import { resetDateLabel } from "./credits";

const answered = (body: unknown) => new Error(JSON.stringify(body));

const rateLimited = {
	error: "Too Many Requests",
	code: "rate_limited",
	details: "Please wait and try again.",
} satisfies ApiErrorBody;

describe("askFailureMessage", () => {
	it("says when the credits refill", () => {
		expect(askFailureMessage(answered(outOfCredits))).toBe(
			`${outOfCredits.details} They refill on ${resetDateLabel(outOfCredits.resetAt)}.`,
		);
	});

	it("shows the details of any other code", () => {
		expect(askFailureMessage(answered(rateLimited))).toBe(rateLimited.details);
	});

	// The API deploys on its own, so it can send a code that this build has never seen.
	it("shows the details of a code this build does not know", () => {
		const newer = { ...rateLimited, code: "code_from_a_newer_api" };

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
		["a body with no details", JSON.stringify({ ...rateLimited, details: undefined })],
		["a body with empty details", JSON.stringify({ ...rateLimited, details: "" })],
		["a body with an empty error", JSON.stringify({ ...rateLimited, error: "" })],
		["a credits body with empty details", JSON.stringify({ ...outOfCredits, details: "" })],
		["a body with blank details", JSON.stringify({ ...rateLimited, details: "  " })],
		["a body with a blank error", JSON.stringify({ ...rateLimited, error: "\n\t " })],
		["a credits body with blank details", JSON.stringify({ ...outOfCredits, details: "  " })],
		["a credits body with no reset time", JSON.stringify({ ...outOfCredits, resetAt: undefined })],
	])("does not show %s", (_case, body) => {
		expect(askFailureMessage(new Error(body))).toBe(UNEXPECTED_FAILURE);
	});
});
