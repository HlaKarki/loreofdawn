import { createMiddleware } from "hono/factory";
import type { AuthedEnv } from "@/types";
import { RATE_LIMITED } from "@/errors";

const FORWARDED_HEADERS = [
	"X-RateLimit-Policy",
	"X-RateLimit-Limit",
	"X-RateLimit-Remaining",
	"X-RateLimit-Reset",
	"Retry-After",
];

export const askRateLimiter = createMiddleware<AuthedEnv>(async (c, next) => {
	// The URL has many spellings of one route, so the key names the limit and leaves the path out.
	const actorKey = `ask:user:${c.get("clerkUserId")}`;
	const stub = c.env.RateLimiter.get(c.env.RateLimiter.idFromName(actorKey));
	const result = await stub.fetch("https://do", { method: "POST" });

	for (const header of FORWARDED_HEADERS) {
		const value = result.headers.get(header);
		if (value) c.header(header, value);
	}

	if (result.status === 429) return c.json(RATE_LIMITED, 429);

	await next();
});
