import { type UserCreditsResponse, usersTable } from "@repo/database";
import { eq } from "drizzle-orm";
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

export function currentCredits(stored: Credits, now: number): Credits {
	if (now < stored.resetAt) return stored;
	const periods = Math.floor((now - stored.resetAt) / CREDIT_PERIOD_MS) + 1;
	return {
		remaining: CREDIT_ALLOWANCE,
		total: CREDIT_ALLOWANCE,
		resetAt: stored.resetAt + periods * CREDIT_PERIOD_MS,
	};
}

export function newUserCredits(now: number): Credits {
	return { remaining: CREDIT_ALLOWANCE, total: CREDIT_ALLOWANCE, resetAt: now + CREDIT_PERIOD_MS };
}

export async function readCredits(
	db: PostgresJsDatabase,
	clerkUserId: string,
	now: number,
): Promise<Credits | undefined> {
	const [stored] = await db
		.select(CREDIT_COLUMNS)
		.from(usersTable)
		.where(eq(usersTable.clerk_user_id, clerkUserId));
	return stored && currentCredits(stored, now);
}

export async function spendCredit(
	db: PostgresJsDatabase,
	clerkUserId: string,
	now: number,
): Promise<Credits | undefined> {
	const isUser = eq(usersTable.clerk_user_id, clerkUserId);
	return db.transaction(async (tx) => {
		// The row lock makes a second spend wait, so it reads the balance this one leaves behind.
		const [stored] = await tx.select(CREDIT_COLUMNS).from(usersTable).where(isUser).for("update");
		if (!stored) return undefined;

		const credits = currentCredits(stored, now);
		if (credits.remaining < CREDIT_COST_PER_ASK) return undefined;

		const spent = { ...credits, remaining: credits.remaining - CREDIT_COST_PER_ASK };
		await tx
			.update(usersTable)
			.set({ ...toCreditColumns(spent), updatedAt: now })
			.where(isUser);
		return spent;
	});
}
