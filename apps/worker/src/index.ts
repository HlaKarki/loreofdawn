import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { apiRouter } from "@/routes";
import { errorHandler } from "@/middleware/error";
import type { Env, Bindings } from "@/types";
import { createDb } from "@/db";
import { runMlSync } from "@/services/ml-sync/run";
export { RateLimitBucket } from "@/durable-objects/rateLimitBucket";

const allowedOrigins = new Set([
	"https://loreofdawn.com",
	"https://www.loreofdawn.com",
	"https://cf-api.loreofdawn.com",
	"https://clerk.auth.loreofdawn.com",
	"https://api.clerk.com",
	"http://localhost:1201",
]);

export const app = new Hono<Env>();

app.use("*", logger());
app.use(
	"*",
	cors({
		origin: (origin) => (origin && allowedOrigins.has(origin) ? origin : "https://loreofdawn.com"),
		credentials: true,
		allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
		allowHeaders: ["Content-Type", "Authorization", "User-Agent", "user-agent"],
	}),
);
app.onError(errorHandler);

app.route("/", apiRouter);

const scheduled: ExportedHandlerScheduledHandler<Bindings> = async (_event, env, _ctx) => {
	const db = createDb(env.HYPERDRIVE.connectionString);

	const summary = await runMlSync(db, env);
	const log = summary.ok ? console.log : console.error;
	log(
		`[ml-sync] ${summary.ok ? "ok" : "FAILED"} in ${summary.durationMs}ms`,
		JSON.stringify(summary.stages),
	);
};

export default {
	fetch: app.fetch,
	scheduled,
};
