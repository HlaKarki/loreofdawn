import { createTextStreamResponse } from "ai";
import { Context } from "hono";
import { Logger, BOARD_DEFAULT_RANK, rankLabel } from "@repo/utils";
import { QUESTION_MAX_LENGTH } from "@repo/database";
import { HeroService } from "@/services/heroes.service";
import { AiService, MODEL } from "@/services/ai.service";
import { DbService } from "@/services/db.service";
import { z } from "zod";
import type { AuthedEnv } from "@/types";
import { cacheKvLayer } from "@/middleware/cache";
import { CREDIT_COST_PER_ASK, readCredits, spendCredit } from "@/services/credits";
import {
	CREDIT_DEDUCTION_FAILED,
	invalidRequest,
	MODEL_FAILED,
	MODEL_FAILED_STATUS,
	outOfCredits,
	QUERY_FAILED,
	queryRejected,
	USER_NOT_FOUND,
} from "@/errors";
import { createDb } from "@/db";

const cV = "v1.0.4";
const HERO_LIST_TTL_SECONDS = 60 * 60 * 24;
const QUERY_RESULT_TTL_SECONDS = 60 * 60;
export const QUERY_TIMEOUT_MS = 10_000;

const input_schema = z.object({
	question: z.string().min(1).max(QUESTION_MAX_LENGTH),
});

export const askQuestionsHandler = async (c: Context<AuthedEnv>) => {
	const now = Date.now();
	const pathname = new URL(c.req.url).pathname;
	const clerkUserId = c.get("clerkUserId");

	const validation = input_schema.safeParse(await c.req.json().catch(() => null));
	if (!validation.success) {
		return c.json(invalidRequest(validation.error.errors), 400);
	}

	const db = createDb(c.env.HYPERDRIVE.connectionString);
	// The model writes this SQL, so it only ever runs as readonly_user.
	const readonlyDb = createDb(c.env.HYPERDRIVE_READONLY.connectionString);

	const heroService = new HeroService(db);

	const ip = c.req.header("CF-Connecting-IP");
	const input = validation.data;
	Logger.info(pathname, { ip, ...validation.data });

	const credits = await readCredits(db, clerkUserId, now);
	if (!credits) return c.json(USER_NOT_FOUND, 404);
	if (credits.remaining < CREDIT_COST_PER_ASK) {
		Logger.warn(pathname, { ip, clerkUserId, message: "Insufficient credits" });
		return c.json(outOfCredits(credits.resetAt), 402);
	}

	const shaQuestion = await cacheKvLayer.shaCacheKey(input.question, 16);
	const heroMetadata = await cacheKvLayer.tryFetch(
		c,
		`heroMetadata:askQuestionsHandler:${cV}`,
		async () => {
			return await heroService.getHeroListForAi();
		},
		{ ttlSeconds: HERO_LIST_TTL_SECONDS },
	);
	const aiService = new AiService(c.env.DEEPSEEK_API_KEY);

	const sqlResult = await cacheKvLayer.tryFetch(c, `sqlResult:${cV}:${shaQuestion}`, async () => {
		return await aiService.generateSqlQuery(
			pathname,
			input.question,
			heroMetadata,
			MODEL.sqlTimeoutMs,
		);
	});

	if ("error" in sqlResult) {
		Logger.error(pathname, { ip, sqlResult });
		if ("code" in sqlResult) return c.json(MODEL_FAILED, MODEL_FAILED_STATUS);
		return c.json(queryRejected(sqlResult.error), 400);
	}

	const shaSqlResult = await cacheKvLayer.shaCacheKey(sqlResult.sql, 16);
	const queryResult = await cacheKvLayer.tryFetch(
		c,
		`queryResult:${shaSqlResult}`,
		async () => {
			return await DbService.executeSqlQuery(sqlResult.sql, readonlyDb, QUERY_TIMEOUT_MS);
		},
		{
			ttlSeconds: QUERY_RESULT_TTL_SECONDS,
			isUnfilled: (result) => Array.isArray(result) && result.length === 0,
		},
	);

	if ("error" in queryResult) {
		Logger.error(pathname, { ip, queryResult });
		return c.json(QUERY_FAILED, 500);
	}

	const answer = await aiService.startAnswer(
		pathname,
		buildResponsePrompt(queryResult),
		input.question,
		MODEL.firstTextTimeoutMs,
	);
	if (!answer) return c.json(MODEL_FAILED, MODEL_FAILED_STATUS);

	// A concurrent request can spend the last credit after the check above, so this can still find none.
	const spent = await spendCredit(db, clerkUserId, now).catch(async (error: unknown) => {
		await answer.cancel();
		throw error;
	});
	if (!spent) {
		await answer.cancel();
		Logger.error(pathname, {
			ip,
			clerkUserId,
			message: "Failed to deduct credit (likely concurrent requests)",
		});
		return c.json(CREDIT_DEDUCTION_FAILED, 409);
	}
	Logger.info(pathname, {
		clerkUserId,
		creditsRemaining: spent.remaining,
		message: "Credit deducted successfully",
	});

	Logger.info(pathname, { sqlQuery: sqlResult.sql, queryResult: queryResult });

	return createTextStreamResponse({ textStream: answer });
};

const buildResponsePrompt = (queryResults: unknown) => `
You are answering questions about Mobile Legends: Bang Bang heroes using SQL query results.
You respond in markdown syntax.

Keep responses brief wherever possible. Do not be lengthier than 1000 words.

### Response Style Rules:
1. **Be conversational and natural** - Answer like you're talking to a friend, not reading from a database
2. **Never mention the context** - Don't say "Based on the context...", "According to the data...", or "The information shows..."
3. **Be specific and accurate** - Use exact numbers, names, and details from the query results
4. **Pick interesting details** - For lore/story questions, choose surprising or noteworthy facts, not generic info
5. **Keep it concise** - If asked for "one fact", give one fact. Don't over-explain.

### Examples:

❌ BAD: "Of course! Based on the context provided, Bruno has the highest win rate with 52.3%."
✅ GOOD: "Bruno has the highest win rate at 52.3%."

❌ BAD: "According to the query results, Miya is a hero in the game with various attributes..."
✅ GOOD: "Miya is the game's very first hero and appears on every MLBB app icon as the official mascot."

❌ BAD: "The database shows that Fanny's win rate is..."
✅ GOOD: "Fanny has a 48.5% win rate in ${rankLabel(BOARD_DEFAULT_RANK)} rank."

### CONTEXT
${JSON.stringify(queryResults)}
`;
