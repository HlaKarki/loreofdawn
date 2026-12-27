import type { usersTable } from "../schemas/users.schema";

export type UserCreditsResponse = Pick<
	typeof usersTable.$inferSelect,
	"credits_remaining" | "credits_total" | "credits_reset_at"
>;
