import { Hono } from "hono";
import { logger } from "hono/logger";
import { apiRouter } from "@/routes";
import { corsPolicy } from "@/middleware/cors";
import { errorHandler } from "@/middleware/error";
import type { Env, Bindings } from "@/types";
import { createDb } from "@/db";
import { runMlSync } from "@/services/ml-sync/run";
export { RateLimitBucket } from "@/durable-objects/rateLimitBucket";

export const app = new Hono<Env>();

app.use("*", logger());
app.use("*", corsPolicy);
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
