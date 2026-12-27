import { usersTable } from "@repo/database";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	CREDIT_ALLOWANCE,
	CREDIT_COST_PER_ASK,
	CREDIT_PERIOD_MS,
	type Credits,
	newUserCredits,
	readCredits,
	spendCredit,
	toCreditColumns,
} from "../src/services/credits";
import { withDatabase } from "./helpers/database";
import { userRow } from "./helpers/seed";

const USER = "user_credits_test";
const UNKNOWN_USER = "user_without_row";
const RESET_AT = Date.UTC(2027, 0, 1);
const BEFORE_RESET = RESET_AT - 1;
const SEVERAL_PERIODS_LATER = RESET_AT + 3 * CREDIT_PERIOD_MS + 1;
const SPENDERS = 5;
// The total is above the allowance, so a refill that keeps the stored total shows.
const STORED: Credits = { remaining: 3, total: CREDIT_ALLOWANCE * 4, resetAt: RESET_AT };

const refilledTo = (periods: number): Credits => ({
	remaining: CREDIT_ALLOWANCE,
	total: CREDIT_ALLOWANCE,
	resetAt: RESET_AT + periods * CREDIT_PERIOD_MS,
});

const spentFrom = (credits: Credits, spends = 1): Credits => ({
	...credits,
	remaining: credits.remaining - spends * CREDIT_COST_PER_ASK,
});

// Walks the reset times one period at a time, so it shares no arithmetic with the query.
function expectedAt(stored: Credits, now: number): Credits {
	if (now < stored.resetAt) return stored;
	let resetAt = stored.resetAt;
	while (resetAt <= now) resetAt += CREDIT_PERIOD_MS;
	return { remaining: CREDIT_ALLOWANCE, total: CREDIT_ALLOWANCE, resetAt };
}

const GENERATED = [-1, 0, 1, 2, 3, 7, 12, 13, 100, 1000].flatMap((periods) =>
	[-1, 0, 1, CREDIT_PERIOD_MS / 3].map((offset) => periods * CREDIT_PERIOD_MS + offset),
);

const store = (credits: Credits) =>
	withDatabase((db) => db.insert(usersTable).values(userRow(USER, credits)));
const storedRow = () => withDatabase(async (db) => (await db.select().from(usersTable))[0]);
const read = (now: number, userId = USER) => withDatabase((db) => readCredits(db, userId, now));
const spend = (now: number, userId = USER) => withDatabase((db) => spendCredit(db, userId, now));

async function statementsFrom(work: (db: PostgresJsDatabase) => Promise<unknown>) {
	const statements: { query: string; params: unknown[] }[] = [];
	await withDatabase(work, { logQuery: (query, params) => statements.push({ query, params }) });
	return statements;
}

const lockWaits = () =>
	withDatabase(async (db) => {
		const [row] = await db.execute<{ count: number }>(
			"SELECT count(*)::int AS count FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
		);
		return row.count;
	});

async function spendTogether(now: number) {
	let spends: ReturnType<typeof spend>[] = [];
	await withDatabase((db) =>
		db.transaction(async (tx) => {
			await tx.select().from(usersTable).for("update");
			spends = Array.from({ length: SPENDERS }, () => spend(now));
			// Every spend has to be waiting on the row before it is released, or they do not overlap.
			await vi.waitFor(async () => expect(await lockWaits()).toBe(SPENDERS));
		}),
	);
	return Promise.all(spends);
}

afterEach(() => withDatabase((db) => db.delete(usersTable)));

describe("readCredits", () => {
	it("keeps the stored credits 1 ms before the reset time", async () => {
		await store(STORED);
		expect(await read(BEFORE_RESET)).toEqual(STORED);
	});

	it.each([
		["exactly at the reset time", RESET_AT, 1],
		["1 ms after it", RESET_AT + 1, 1],
		["1 ms before the next reset time", RESET_AT + CREDIT_PERIOD_MS - 1, 1],
		["exactly on a later reset time", RESET_AT + 2 * CREDIT_PERIOD_MS, 3],
		["several periods later", SEVERAL_PERIODS_LATER, 4],
	])("refills to the allowance %s", async (_when, now, periods) => {
		await store(STORED);
		expect(await read(now)).toEqual(refilledTo(periods));
	});

	it.each(GENERATED)("agrees with the rule %i ms from the reset time", async (offset) => {
		await store(STORED);
		expect(await read(RESET_AT + offset)).toEqual(expectedAt(STORED, RESET_AT + offset));
	});

	it("never writes", async () => {
		await store(STORED);
		const before = await storedRow();

		await read(SEVERAL_PERIODS_LATER);

		expect(await storedRow()).toEqual(before);
	});

	it("finds nothing for a user with no row", async () => {
		expect(await read(BEFORE_RESET, UNKNOWN_USER)).toBeUndefined();
	});

	it("sends the time with the query, so a cached balance cannot answer it", async () => {
		await store(STORED);

		const statements = await statementsFrom((db) => readCredits(db, USER, BEFORE_RESET));

		expect(statements).toHaveLength(1);
		expect(statements[0].params).toContain(BEFORE_RESET);
	});
});

describe("newUserCredits", () => {
	it("gives the allowance with the first reset one period away", () => {
		expect(newUserCredits(RESET_AT)).toEqual(refilledTo(1));
	});
});

describe("spendCredit", () => {
	it("spends one question's cost", async () => {
		await store(STORED);

		expect(await spend(BEFORE_RESET)).toEqual(spentFrom(STORED));
		expect(await storedRow()).toMatchObject({
			...toCreditColumns(spentFrom(STORED)),
			updatedAt: BEFORE_RESET,
		});
	});

	it.each([
		["at the reset time", RESET_AT, 1],
		["several periods later", SEVERAL_PERIODS_LATER, 4],
	])("refills and then spends %s", async (_when, now, periods) => {
		await store({ ...STORED, remaining: 0 });
		const expected = spentFrom(refilledTo(periods));

		expect(await spend(now)).toEqual(expected);
		expect(await storedRow()).toMatchObject(toCreditColumns(expected));
	});

	it("spends nothing at zero before the reset time", async () => {
		await store({ ...STORED, remaining: 0 });
		const before = await storedRow();

		expect(await spend(BEFORE_RESET)).toBeUndefined();
		expect(await storedRow()).toEqual(before);
	});

	it("spends nothing for a user with no row", async () => {
		expect(await spend(BEFORE_RESET, UNKNOWN_USER)).toBeUndefined();
	});

	it("spends in one statement, so no earlier read can go stale", async () => {
		await store(STORED);

		const statements = await statementsFrom((db) => spendCredit(db, USER, BEFORE_RESET));

		expect(statements.map(({ query }) => query.split(" ")[0])).toEqual(["update"]);
	});

	it("gives the last credit to only one of several concurrent spends", async () => {
		await store({ ...STORED, remaining: CREDIT_COST_PER_ASK });

		const results = await spendTogether(BEFORE_RESET);

		expect(results.filter(Boolean)).toHaveLength(1);
		expect(await storedRow()).toMatchObject({ credits_remaining: 0 });
	});

	it("refills once when several spends arrive after the reset time", async () => {
		await store({ ...STORED, remaining: 0 });

		const results = await spendTogether(RESET_AT);

		expect(results.filter(Boolean)).toHaveLength(SPENDERS);
		expect(await storedRow()).toMatchObject(toCreditColumns(spentFrom(refilledTo(1), SPENDERS)));
	});
});
