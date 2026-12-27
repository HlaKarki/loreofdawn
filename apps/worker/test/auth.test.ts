import { beforeEach, describe, expect, it } from "vitest";
import { AUTH_REQUIRED, INVALID_TOKEN, TOKEN_WITHOUT_USER } from "../src/errors";
import { createApi } from "./helpers/api";
import { serveClerkKeys, sessionToken } from "./helpers/clerk";

const SIGNED_IN_ROUTE = "/v1/users/me";
const BINDING_FAILURE = "the database binding is gone";

beforeEach(serveClerkKeys);

const signedIn = async (userId: string) => ({
	headers: { Authorization: `Bearer ${await sessionToken(userId)}` },
});

describe("a route behind sign in", () => {
	it.each([
		["no token", async () => ({}), AUTH_REQUIRED],
		["a token that names no user", () => signedIn(""), TOKEN_WITHOUT_USER],
	])("answers 401 for %s", async (_case, init, body) => {
		const { request } = createApi();

		const response = await request(SIGNED_IN_ROUTE, await init());

		expect({ status: response.status, body: await response.json() }).toEqual({
			status: 401,
			body,
		});
	});

	it("tells every 401 caller to do the same thing", () => {
		expect([INVALID_TOKEN.details, TOKEN_WITHOUT_USER.details]).toEqual([
			AUTH_REQUIRED.details,
			AUTH_REQUIRED.details,
		]);
	});

	// Hono only hands Error instances to the error handler, so any other value reaches the caller.
	it("does not report a failure in the handler as a bad token", async () => {
		const { request } = createApi({
			HYPERDRIVE: {
				get connectionString(): string {
					throw BINDING_FAILURE;
				},
			} as unknown as Hyperdrive,
		});

		await expect(request(SIGNED_IN_ROUTE, await signedIn("user_auth_test"))).rejects.toBe(
			BINDING_FAILURE,
		);
	});
});
