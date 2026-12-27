import { createMiddleware } from "hono/factory";
import type { AuthedEnv } from "@/types";
import { verifyToken } from "@clerk/backend";
import { AUTH_REQUIRED, INVALID_TOKEN, TOKEN_WITHOUT_USER } from "@/errors";

export const requireAuth = createMiddleware<AuthedEnv>(async (c, next) => {
	const token = c.req.header("Authorization")?.replace("Bearer ", "");
	if (!token) return c.json(AUTH_REQUIRED, 401);

	const payload = await verifyToken(token, { secretKey: c.env.CLERK_SECRET_KEY }).catch(
		(error: unknown) => {
			console.error("Token verification failed:", error);
			return undefined;
		},
	);
	if (!payload) return c.json(INVALID_TOKEN, 401);
	if (!payload.sub) return c.json(TOKEN_WITHOUT_USER, 401);

	c.set("clerkUserId", payload.sub);
	await next();
});
