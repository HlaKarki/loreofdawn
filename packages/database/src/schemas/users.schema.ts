import { bigint, index, pgTable, integer, serial, text } from "drizzle-orm/pg-core";

export const usersTable = pgTable(
	"users",
	{
		id: serial("id").primaryKey(),
		clerk_user_id: text("clerk_user_id").unique(),
		name: text("name").notNull(),
		imageUrl: text("imageUrl").notNull(),
		email: text("email").notNull(),
		tier: text("tier").notNull(),
		credits_remaining: integer("credits_remaining").notNull(),
		credits_total: integer("credits_total").notNull(),
		credits_reset_at: bigint("credits_reset_at", { mode: "number" }).notNull(),
		stripe_customer_id: text("stripe_customer_id"),
		stripe_subscription_id: text("stripe_subscription_id"),
		stripe_subscription_status: text("stripe_subscription_status"),
		createdAt: bigint("createdAt", { mode: "number" }).notNull(),
		updatedAt: bigint("updatedAt", { mode: "number" }).notNull(),
	},
	(t) => [index("usersTable:clerkUserId").on(t.clerk_user_id)],
).enableRLS();
