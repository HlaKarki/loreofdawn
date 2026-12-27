import { usersTable } from "@repo/database";
import { eq, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

export class CreditService {
	private readonly db: PostgresJsDatabase;

	constructor(db: PostgresJsDatabase) {
		this.db = db;
	}

	async useCredit(clerkUserId: string): Promise<{ credits_remaining: number }> {
		// The balance check sits in the WHERE, so two requests can't both spend the last credit.
		const [result] = await this.db
			.update(usersTable)
			.set({
				credits_remaining: sql`${usersTable.credits_remaining} - 1`,
				updatedAt: Date.now(),
			})
			.where(
				sql`${usersTable.clerk_user_id} = ${clerkUserId} AND ${usersTable.credits_remaining} >= 1`,
			)
			.returning({ credits_remaining: usersTable.credits_remaining });

		if (!result) {
			throw new Error("Insufficient credits");
		}

		return result;
	}

	async hasCredits(clerkUserId: string): Promise<boolean> {
		const [user] = await this.db
			.select({ credits_remaining: usersTable.credits_remaining })
			.from(usersTable)
			.where(eq(usersTable.clerk_user_id, clerkUserId))
			.limit(1);

		return user ? user.credits_remaining >= 1 : false;
	}
}
