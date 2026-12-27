import { usersTable } from "@repo/database";
import { eq } from "drizzle-orm";
import { Logger } from "@repo/utils";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

// users.tier is NOT NULL with no default, so every insert has to send a value.
export const NEW_USER_TIER = "free";

export class UserService {
	private readonly db: PostgresJsDatabase;

	constructor(db: PostgresJsDatabase) {
		this.db = db;
	}

	async createUser(
		data: Omit<typeof usersTable.$inferInsert, "id" | "createdAt" | "updatedAt">,
		now: number,
	) {
		try {
			const [user] = await this.db
				.insert(usersTable)
				.values({
					...data,
					createdAt: now,
					updatedAt: now,
				})
				.returning();

			Logger.info("", { message: `${user.id} User created: ${user.clerk_user_id}` });
			return user;
		} catch (error) {
			Logger.error("", { message: `Failed to create user: ${error}` });
			throw error;
		}
	}

	async updateUser(
		clerkUserId: string,
		data: {
			email?: string;
			name?: string;
			imageUrl?: string;
		},
		now: number,
	) {
		try {
			const [user] = await this.db
				.update(usersTable)
				.set({
					...data,
					updatedAt: now,
				})
				.where(eq(usersTable.clerk_user_id, clerkUserId))
				.returning();

			Logger.info("", { message: `User updated in DB: ${user}` });
			return user;
		} catch (error) {
			Logger.error("", { message: `Failed to update user: ${error}` });
			throw error;
		}
	}

	async deleteUser(clerkUserId: string) {
		try {
			const [user] = await this.db
				.delete(usersTable)
				.where(eq(usersTable.clerk_user_id, clerkUserId))
				.returning();

			Logger.info("", { message: `User deleted from DB: ${user}` });
			return user;
		} catch (error) {
			Logger.error("", { message: `Failed to delete user: ${error}` });
			throw error;
		}
	}
}
