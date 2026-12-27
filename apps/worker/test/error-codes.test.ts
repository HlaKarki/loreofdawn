import { type ApiErrorCode, usersTable } from "@repo/database";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { newUserCredits, toCreditColumns } from "../src/services/credits";
import type { Bindings } from "../src/types";
import { createApi } from "./helpers/api";
import { serveClerkKeys, sessionToken } from "./helpers/clerk";
import { resetDatabase, withDatabase } from "./helpers/database";
import { rejects, says, serveModel, streams } from "./helpers/model";
import { userRow } from "./helpers/seed";

const FUNDED = "user_funded";
const EMPTY = "user_empty";
const RACED = "user_raced";
const MISSING = "user_without_row";
const CREDITS = newUserCredits(Date.now());
const NO_CREDITS = { ...CREDITS, remaining: 0 };
const sqlReply = (reply: object) => says(JSON.stringify(reply));

beforeAll(async () => {
	await withDatabase((db) =>
		db
			.insert(usersTable)
			.values([userRow(FUNDED, CREDITS), userRow(EMPTY, NO_CREDITS), userRow(RACED, CREDITS)]),
	);
});
afterAll(resetDatabase);

beforeEach(() => {
	serveClerkKeys();
	vi.spyOn(console, "error").mockImplementation(() => {});
	return () => vi.restoreAllMocks();
});

const bearer = async (userId: string) => ({
	Authorization: `Bearer ${await sessionToken(userId)}`,
});

const me = (headers: Record<string, string>) => createApi().request("/v1/users/me", { headers });

async function ask(userId: string, body: object = { question: "who?" }, env?: Partial<Bindings>) {
	const init = { method: "POST", headers: await bearer(userId), body: JSON.stringify(body) };
	return createApi(env).request("/v1/ai/ask", init);
}

const fullBucket = {
	idFromName: (name: string) => name,
	get: () => ({ fetch: async () => new Response(null, { status: 429 }) }),
} as unknown as DurableObjectNamespace;

const brokenKv = {
	get: async () => {
		throw new Error("kv unavailable");
	},
} as unknown as KVNamespace;

type Row = [status: number, send: () => Promise<Response>];

// A code is public contract, so each one is typed out here and a rename has to change this table.
const CONTRACT: Record<ApiErrorCode, Row> = {
	internal_error: [500, () => ask(FUNDED, undefined, { KV: brokenKv })],
	auth_required: [401, () => me({})],
	invalid_token: [401, () => me({ Authorization: "Bearer not-a-token" })],
	token_without_user: [401, async () => me(await bearer(""))],
	user_not_found: [404, async () => me(await bearer(MISSING))],
	invalid_request: [400, () => ask(FUNDED, {})],
	insufficient_credits: [402, () => ask(EMPTY)],
	rate_limited: [429, () => ask(FUNDED, undefined, { RateLimiter: fullBucket })],
	model_failed: [
		500,
		() => {
			serveModel({ sql: rejects });
			return ask(FUNDED);
		},
	],
	query_rejected: [
		400,
		() => {
			serveModel({ sql: sqlReply({ error: "no" }) });
			return ask(FUNDED);
		},
	],
	query_failed: [
		500,
		() => {
			serveModel({ sql: sqlReply({ sql: "SELECT email FROM users", explanation: "x" }) });
			return ask(FUNDED);
		},
	],
	credit_deduction_failed: [
		409,
		() => {
			serveModel({
				sql: async () => {
					await withDatabase((db) =>
						db
							.update(usersTable)
							.set(toCreditColumns(NO_CREDITS))
							.where(eq(usersTable.clerk_user_id, RACED)),
					);
					return sqlReply({ sql: "SELECT 1", explanation: "x" })();
				},
				answer: streams("an answer"),
			});
			return ask(RACED);
		},
	],
};

describe("the public error codes", () => {
	it.each(Object.entries(CONTRACT).map(([code, row]) => [code, ...row] as const))(
		"answers %s with status %i",
		async (code, status, send) => {
			const response = await send();
			const filled = expect.stringMatching(/\S/);

			expect({ status: response.status, body: await response.json() }).toEqual({
				status,
				body: {
					code,
					error: filled,
					details: filled,
					...(code === "insufficient_credits" && { resetAt: expect.any(Number) }),
				},
			});
		},
	);
});
