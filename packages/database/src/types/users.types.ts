import type { usersTable } from "../schemas/users.schema";

export type UserCreditsResponse = Pick<
	typeof usersTable.$inferSelect,
	"credits_remaining" | "credits_total" | "credits_reset_at"
>;

export type userTableTier = "free" | "master" | "mythical";

export type subscriptionStatus =
	| "active"
	| "canceled"
	| "past_due"
	| "incomplete"
	| "incomplete_expired"
	| "trialing"
	| "unpaid"
	| "paused"
	| null;
