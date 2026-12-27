import { describe, expect, it } from "vitest";
import { createApi, SYNC_TOKEN } from "./helpers/api";

describe("a removed route", () => {
	it.each([
		["GET", "/v1/community/posts"],
		["DELETE", "/v1/heroes/edith"],
		["DELETE", "/v1/heroes/all"],
		["DELETE", "/v1/wikis/edith"],
		["DELETE", "/v1/wikis/all"],
		["POST", "/v1/subscription/checkout"],
		["GET", "/v1/subscription/status"],
		["POST", "/v1/subscription/cancel"],
		["POST", "/v1/subscription/portal"],
		["POST", "/webhooks/stripe"],
	])("%s %s answers 404", async (method, path) => {
		const { request } = createApi();

		const response = await request(path, {
			method,
			headers: { Authorization: `Bearer ${SYNC_TOKEN}` },
		});

		expect(response.status).toBe(404);
	});
});
