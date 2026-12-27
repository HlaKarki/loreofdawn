import { usersTable } from "@repo/database";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { USER_NOT_FOUND } from "../src/errors";
import {
	CREDIT_ALLOWANCE,
	CREDIT_PERIOD_MS,
	type Credits,
	toCreditColumns,
} from "../src/services/credits";
import { createApi } from "./helpers/api";
import { serveClerkKeys, sessionToken } from "./helpers/clerk";
import { withDatabase } from "./helpers/database";
import { userRow } from "./helpers/seed";

const USER = "user_me_test";

const store = (credits: Credits) =>
	withDatabase((db) => db.insert(usersTable).values(userRow(USER, credits)));
const storedRow = () => withDatabase(async (db) => (await db.select().from(usersTable))[0]);

async function me(userId = USER) {
	const { request } = createApi();
	const response = await request("/v1/users/me", {
		headers: { Authorization: `Bearer ${await sessionToken(userId)}` },
	});
	return { status: response.status, body: (await response.json()) as object };
}

beforeEach(serveClerkKeys);
afterEach(() => withDatabase((db) => db.delete(usersTable)));

describe("GET /v1/users/me", () => {
	it("returns the three credit fields and nothing else", async () => {
		const credits = { remaining: 7, total: 20, resetAt: Date.now() + CREDIT_PERIOD_MS };
		await store(credits);
		const { status, body } = await me();

		expect(status).toBe(200);
		expect(Object.keys(body).sort()).toEqual([
			"credits_remaining",
			"credits_reset_at",
			"credits_total",
		]);
		expect(body).toEqual(toCreditColumns(credits));
	});

	it("shows the refill after the reset time without writing the row", async () => {
		const resetAt = Date.now() - 1;
		await store({ remaining: 0, total: 200, resetAt });
		const before = await storedRow();

		expect((await me()).body).toEqual(
			toCreditColumns({
				remaining: CREDIT_ALLOWANCE,
				total: CREDIT_ALLOWANCE,
				resetAt: resetAt + CREDIT_PERIOD_MS,
			}),
		);
		expect(await storedRow()).toEqual(before);
	});

	it("answers 404 for a user with no row", async () => {
		expect(await me("user_without_row")).toEqual({ status: 404, body: USER_NOT_FOUND });
	});
});
