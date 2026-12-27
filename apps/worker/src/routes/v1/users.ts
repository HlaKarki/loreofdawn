import { Hono } from "hono";
import type { AuthedEnv } from "@/types";
import { requireAuth } from "@/middleware/auth";
import { readCredits, toCreditColumns } from "@/services/credits";
import { USER_NOT_FOUND } from "@/errors";
import { createDb } from "@/db";

export const usersRouter = new Hono<AuthedEnv>();

usersRouter.get("/me", requireAuth, async (c) => {
	const db = createDb(c.env.HYPERDRIVE.connectionString);
	const credits = await readCredits(db, c.get("clerkUserId"), Date.now());
	if (!credits) return c.json(USER_NOT_FOUND, 404);

	return c.json(toCreditColumns(credits));
});
