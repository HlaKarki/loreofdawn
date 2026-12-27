import { describe, expect, it } from "vitest";
import { createApi, SYNC_TOKEN } from "./helpers/api";

describe("a removed route", () => {
	it.each([["GET", "/v1/community/posts"]])("%s %s answers 404", async (method, path) => {
		const { request } = createApi();

		const response = await request(path, {
			method,
			headers: { Authorization: `Bearer ${SYNC_TOKEN}` },
		});

		expect(response.status).toBe(404);
	});
});
