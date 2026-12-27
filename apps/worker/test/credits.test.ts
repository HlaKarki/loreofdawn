import { usersTable } from "@repo/database";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	CREDIT_ALLOWANCE,
	CREDIT_COST_PER_ASK,
	CREDIT_PERIOD_MS,
	type Credits,
	currentCredits,
	newUserCredits,
	spendCredit,
	toCreditColumns,
} from "../src/services/credits";
import { withDatabase } from "./helpers/database";
import { userRow } from "./helpers/seed";

const USER = "user_credits_test";
const RESET_AT = Date.UTC(2027, 0, 1);
const BEFORE_RESET = RESET_AT - 1;

const refilledTo = (periods: number): Credits => ({
	remaining: CREDIT_ALLOWANCE,
	total: CREDIT_ALLOWANCE,
	resetAt: RESET_AT + periods * CREDIT_PERIOD_MS,
});

const store = (credits: Credits) =>
	withDatabase((db) => db.insert(usersTable).values(userRow(USER, credits)));
const storedRow = () => withDatabase(async (db) => (await db.select().from(usersTable))[0]);
const spend = (now: number, userId = USER) => withDatabase((db) => spendCredit(db, userId, now));
const lockWaits = () =>
	withDatabase(async (db) => {
		const [row] = await db.execute<{ count: number }>(
			"SELECT count(*)::int AS count FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
		);
		return row.count;
	});

afterEach(() => withDatabase((db) => db.delete(usersTable)));

describe("currentCredits", () => {
	const stored = { remaining: 3, total: 200, resetAt: RESET_AT };

	it("keeps the stored credits before the reset time", () => {
		expect(currentCredits(stored, BEFORE_RESET)).toEqual(stored);
	});

	it.each([
		["exactly at the reset time", RESET_AT, 1],
		["1 ms after it", RESET_AT + 1, 1],
		["1 ms before the next boundary", RESET_AT + CREDIT_PERIOD_MS - 1, 1],
		["exactly on a later boundary", RESET_AT + 2 * CREDIT_PERIOD_MS, 3],
		["several periods later", RESET_AT + 3 * CREDIT_PERIOD_MS + 1, 4],
	])("refills to the allowance %s", (_when, now, periods) => {
		expect(currentCredits(stored, now)).toEqual(refilledTo(periods));
	});
});

describe("newUserCredits", () => {
	it("gives the allowance with the first reset one period away", () => {
		expect(newUserCredits(RESET_AT)).toEqual(refilledTo(1));
	});
});

describe("spendCredit", () => {
	it("spends one question's cost", async () => {
		const stored = { remaining: 3, total: CREDIT_ALLOWANCE, resetAt: RESET_AT };
		await store(stored);
		const expected = { ...stored, remaining: stored.remaining - CREDIT_COST_PER_ASK };

		expect(await spend(BEFORE_RESET)).toEqual(expected);
		expect(await storedRow()).toMatchObject({
			...toCreditColumns(expected),
			updatedAt: BEFORE_RESET,
		});
	});

	it("refills and then spends once the reset time has passed", async () => {
		await store({ remaining: 0, total: 200, resetAt: RESET_AT });
		const expected = { ...refilledTo(1), remaining: CREDIT_ALLOWANCE - CREDIT_COST_PER_ASK };

		expect(await spend(RESET_AT)).toEqual(expected);
		expect(await storedRow()).toMatchObject(toCreditColumns(expected));
	});

	it("spends nothing at zero before the reset time", async () => {
		await store({ remaining: 0, total: CREDIT_ALLOWANCE, resetAt: RESET_AT });
		const before = await storedRow();

		expect(await spend(BEFORE_RESET)).toBeUndefined();
		expect(await storedRow()).toEqual(before);
	});

	it("spends nothing for a user with no row", async () => {
		expect(await spend(BEFORE_RESET, "user_without_row")).toBeUndefined();
	});

	it("gives the last credit to only one of two concurrent spends", async () => {
		await store({ remaining: CREDIT_COST_PER_ASK, total: CREDIT_ALLOWANCE, resetAt: RESET_AT });
		let spends: ReturnType<typeof spend>[] = [];
		await withDatabase((db) =>
			db.transaction(async (tx) => {
				await tx.select().from(usersTable).for("update");
				spends = [spend(BEFORE_RESET), spend(BEFORE_RESET)];
				// Both spends have to be waiting on the row before it is released, or they do not overlap.
				await vi.waitFor(async () => expect(await lockWaits()).toBe(spends.length));
			}),
		);
		const results = await Promise.all(spends);

		expect(results.filter(Boolean)).toHaveLength(1);
		expect(await storedRow()).toMatchObject({ credits_remaining: 0 });
	});
});
