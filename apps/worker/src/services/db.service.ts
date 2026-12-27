import { sql } from "drizzle-orm";
import type { createDb } from "@/db";
import { timeoutMessage } from "@/services/timeout";

export const DbService = {
	executeSqlQuery: async (sqlQuery: string, db: ReturnType<typeof createDb>, timeoutMs: number) => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		let closed: Promise<void> | undefined;
		const limit = new Promise<never>((_, reject) => {
			timer = setTimeout(() => {
				reject(new Error(timeoutMessage("SQL query", timeoutMs)));
				// A plain `end()` waits for the query in flight, so force it with a zero timeout.
				closed = db.$client.end({ timeout: 0 });
			}, timeoutMs);
		});
		try {
			return await Promise.race([db.execute(sql.raw(sqlQuery)), limit]);
		} catch (error) {
			console.error("DB Execute error:", error);
			return { error };
		} finally {
			clearTimeout(timer);
			await closed;
		}
	},
};
