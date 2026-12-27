import { inspect } from "node:util";
import { usersTable } from "@repo/database";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApi, DEEPSEEK_KEY } from "./helpers/api";
import { serveClerkKeys, sessionToken } from "./helpers/clerk";
import { resetDatabase, withDatabase } from "./helpers/database";
import { rejects, says, serveModel, UPSTREAM_DETAIL } from "./helpers/model";
import { GLORY } from "./helpers/seed";

const USER = "user_test";
const CREDITS = 100;
const SQL = `SELECT name, win_rate FROM hero_metas WHERE rank = '${GLORY}' ORDER BY name LIMIT 1`;
const FORBIDDEN_SQL = "SELECT email FROM users";
const goodSql = says(JSON.stringify({ sql: SQL, explanation: "top hero" }));

const MODEL_FAILED = {
	error: "AI request failed",
	code: "model_failed",
	details: "The AI model could not answer. Please try again.",
};
const QUERY_FAILED = {
	error: "Query failed",
	code: "query_failed",
	details: "The query for this question could not be run. Try rephrasing it.",
};

const STACK_FRAME = /\bat .+:\d+:\d+/;

const INTERNALS = [
	/select\s/i,
	/SQL Generator/,
	/Safety Rules/,
	STACK_FRAME,
	/stack/i,
	/deepseek\.com/,
	/upstream/,
	/permission denied/,
	/requestBodyValues|responseHeaders|total_tokens|totalTokens/,
];

function expectNoInternals(text: string) {
	for (const pattern of INTERNALS) expect(text).not.toMatch(pattern);
}

function captureServerLog() {
	const lines: string[] = [];
	vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
		lines.push(...args.map((arg) => (typeof arg === "string" ? arg : inspect(arg))));
	});
	return () => lines.join(" ");
}

// `Logger` writes JSON, which drops the stack, so a stack proves the error itself was logged.
function expectLogged(log: string, message: string) {
	expect(log).toContain(message);
	expect(log).toMatch(STACK_FRAME);
}

beforeAll(async () => {
	await withDatabase((db) =>
		db.insert(usersTable).values({
			clerk_user_id: USER,
			name: "Test",
			imageUrl: "https://images.test/u.png",
			email: "test@example.test",
			tier: "free",
			credits_remaining: CREDITS,
			credits_total: CREDITS,
			credits_reset_at: 0,
			createdAt: 0,
			updatedAt: 0,
		}),
	);
});
afterAll(resetDatabase);

beforeEach(() => {
	// The model SDKs read their keys from the process env, which Workers fills from the bindings.
	vi.stubEnv("DEEPSEEK_API_KEY", DEEPSEEK_KEY);
	serveClerkKeys();
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
});

async function ask(body: object, token?: string, { request } = createApi()) {
	const response = await request("/v1/ai/ask", {
		method: "POST",
		headers: { Authorization: `Bearer ${token ?? (await sessionToken(USER))}` },
		body: JSON.stringify(body),
	});
	return { status: response.status, text: await response.text() };
}

describe("POST /v1/ai/ask when the model fails", () => {
	it("hides the SDK error from the SQL step and logs it in full", async () => {
		serveModel({ sql: rejects });
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "who wins most?" });

		expectNoInternals(text);
		expect({ status, body: JSON.parse(text) }).toEqual({ status: 400, body: MODEL_FAILED });
		expectLogged(serverLog(), UPSTREAM_DETAIL);
		expect(serverLog()).toContain("api.deepseek.com");
		expect(serverLog()).toContain("SQL Generator");
	});

	it("hides what the model sent when it cannot be parsed", async () => {
		const garbled = "not json at all";
		serveModel({ sql: says(garbled) });
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "who wins most?" });

		expectNoInternals(text);
		expect(text).not.toContain(garbled);
		expect({ status, body: JSON.parse(text) }).toEqual({ status: 400, body: MODEL_FAILED });
		expectLogged(serverLog(), garbled);
	});

	it("uses the same code when the answer step fails", async () => {
		serveModel({ sql: goodSql, answer: rejects });
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "who wins most?", stream: false });

		expectNoInternals(text);
		expect({ status, body: JSON.parse(text) }).toEqual({ status: 500, body: MODEL_FAILED });
		expectLogged(serverLog(), UPSTREAM_DETAIL);
	});

	it("streams nothing internal when the answer step fails, and logs the error", async () => {
		serveModel({ sql: goodSql, answer: rejects });
		const serverLog = captureServerLog();
		const { text } = await ask({ question: "who wins most?" });

		expectNoInternals(text);
		expectLogged(serverLog(), UPSTREAM_DETAIL);
	});
});

describe("POST /v1/ai/ask after a failure", () => {
	it("asks the model again instead of serving a cached failure", async () => {
		let attempts = 0;
		serveModel({ sql: () => (attempts++ ? goodSql() : rejects()) });
		const api = createApi();
		const body = { question: "who wins most?", ai: false };

		expect((await ask(body, undefined, api)).status).toBe(400);
		expect((await ask(body, undefined, api)).status).toBe(200);
	});
});

describe("POST /v1/ai/ask when the database fails", () => {
	it("hides the database error and logs it in full", async () => {
		serveModel({ sql: says(JSON.stringify({ sql: FORBIDDEN_SQL, explanation: "x" })) });
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "list emails", debug: true });

		expectNoInternals(text);
		expect(text).not.toContain("users");
		expect({ status, body: JSON.parse(text) }).toEqual({ status: 500, body: QUERY_FAILED });
		expectLogged(serverLog(), "permission denied for table users");
		expect(serverLog()).toContain(FORBIDDEN_SQL);
	});
});

describe("POST /v1/ai/ask when the last credit is spent mid request", () => {
	const setCredits = (credits: number) =>
		withDatabase((db) => db.update(usersTable).set({ credits_remaining: credits }));

	afterEach(() => setCredits(CREDITS));

	it("answers 409 and logs the error object from the deduction", async () => {
		serveModel({
			sql: async () => {
				await setCredits(0);
				return goodSql();
			},
		});

		const consoleError = vi.spyOn(console, "error");
		const { status } = await ask({ question: "who?", ai: false });

		expect(status).toBe(409);
		expect(consoleError).toHaveBeenCalledWith(expect.any(String), expect.any(Error));
	});
});

describe("POST /v1/ai/ask responses", () => {
	it("ignores the debug flag", async () => {
		serveModel({ sql: goodSql, answer: says("Luo Yi.") });
		const { status, text } = await ask({ question: "who?", stream: false, debug: true });

		expect(status).toBe(200);
		expect(JSON.parse(text)).toEqual({
			response: "Luo Yi.",
			credits_remaining: expect.any(Number),
		});
	});

	it("returns rows without the SQL or token usage when no answer is wanted", async () => {
		serveModel({ sql: goodSql });
		const { status, text } = await ask({ question: "who?", ai: false, debug: true });

		expect(status).toBe(200);
		expect(JSON.parse(text)).toEqual({
			queryResult: [{ name: "Chang'e", win_rate: 0.53 }],
			credits_remaining: expect.any(Number),
		});
	});

	it("passes on the reason the model gives for refusing a question, and logs it", async () => {
		const reason = "I only answer hero questions.";
		serveModel({ sql: says(JSON.stringify({ error: reason })) });
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "what is the weather?" });

		expect({ status, body: JSON.parse(text) }).toEqual({
			status: 400,
			body: { error: "Invalid query", code: "query_rejected", details: reason },
		});
		expect(serverLog()).toContain(reason);
	});

	it("does not say why a token was rejected", async () => {
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "who?" }, await sessionToken(USER, "ins_other"));

		expect(text).not.toMatch(/ins_|jwks|kid|secret/i);
		expect({ status, body: JSON.parse(text) }).toEqual({
			status: 401,
			body: { error: "Invalid token", code: "invalid_token" },
		});
		expect(serverLog()).toContain("ins_other");
	});
});
