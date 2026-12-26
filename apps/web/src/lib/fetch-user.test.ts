import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchUser } from "./fetch-user";

const URL_ME = "https://api.example.test/v1/users/me";

const respond = (status: number, body: unknown) => {
	const fetch = vi.fn(async () => Response.json(body, { status }));
	vi.stubGlobal("fetch", fetch);
	return fetch;
};

describe("fetchUser", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each([401, 404])(
		"rejects a %i instead of passing the error body on as a user",
		async (status) => {
			respond(status, { error: "User not found" });

			await expect(fetchUser(URL_ME, "token")).rejects.toThrow(String(status));
		},
	);

	it("resolves to the user and sends the token", async () => {
		const user = { tier: "free", credits_total: 10, credits_remaining: 7 };
		const fetch = respond(200, user);

		await expect(fetchUser(URL_ME, "token")).resolves.toEqual(user);
		expect(fetch).toHaveBeenCalledWith(URL_ME, {
			headers: { Authorization: "Bearer token" },
		});
	});
});
