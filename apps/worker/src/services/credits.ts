import { type UserCreditsResponse, usersTable } from "@repo/database";
import { and, type Column, eq, gte, type SQL, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

export const CREDIT_ALLOWANCE = 50;
export const CREDIT_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;
export const CREDIT_COST_PER_ASK = 1;

export type Credits = { remaining: number; total: number; resetAt: number };

const CREDIT_COLUMNS = {
	remaining: usersTable.credits_remaining,
	total: usersTable.credits_total,
	resetAt: usersTable.credits_reset_at,
};

export const toCreditColumns = (credits: Credits): UserCreditsResponse => ({
	credits_remaining: credits.remaining,
	credits_total: credits.total,
	credits_reset_at: credits.resetAt,
});

export function newUserCredits(now: number): Credits {
	return { remaining: CREDIT_ALLOWANCE, total: CREDIT_ALLOWANCE, resetAt: now + CREDIT_PERIOD_MS };
}

function creditsAt(now: number) {
	const at = sql`${now}::bigint`;
	const due = sql`${usersTable.credits_reset_at} <= ${at}`;
	const nextReset = sql`${usersTable.credits_reset_at} + ((${at} - ${usersTable.credits_reset_at}) / ${CREDIT_PERIOD_MS} + 1) * ${CREDIT_PERIOD_MS}`;
	const onceDue = (refilled: SQL | number, stored: Column) =>
		sql`case when ${due} then ${refilled} else ${stored} end`.mapWith(Number);
	return {
		remaining: onceDue(CREDIT_ALLOWANCE, usersTable.credits_remaining),
		total: onceDue(CREDIT_ALLOWANCE, usersTable.credits_total),
		resetAt: onceDue(nextReset, usersTable.credits_reset_at),
	};
}

export async function readCredits(
	db: PostgresJsDatabase,
	clerkUserId: string,
	now: number,
): Promise<Credits | undefined> {
	// Hyperdrive caches reads and writes never clear it, so `now` has to stay a query parameter.
	const [credits] = await db
		.select(creditsAt(now))
		.from(usersTable)
		.where(eq(usersTable.clerk_user_id, clerkUserId));
	return credits;
}

export async function spendCredit(
	db: PostgresJsDatabase,
	clerkUserId: string,
	now: number,
): Promise<Credits | undefined> {
	const current = creditsAt(now);
	const [spent] = await db
		.update(usersTable)
		.set({
			credits_remaining: sql`${current.remaining} - ${CREDIT_COST_PER_ASK}`,
			credits_total: current.total,
			credits_reset_at: current.resetAt,
			updatedAt: now,
		})
		.where(
			and(eq(usersTable.clerk_user_id, clerkUserId), gte(current.remaining, CREDIT_COST_PER_ASK)),
		)
		.returning(CREDIT_COLUMNS);
	return spent;
}
