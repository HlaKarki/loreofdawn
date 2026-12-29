import { inspect } from "node:util";
import { heroMetaDataTable, QUESTION_MAX_LENGTH, usersTable } from "@repo/database";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ASK_RATE_LIMIT } from "../src/durable-objects/rateLimitBucket";
import {
	CREDIT_DEDUCTION_FAILED,
	INVALID_TOKEN,
	invalidRequest,
	MODEL_FAILED,
	MODEL_FAILED_STATUS,
	outOfCredits,
	QUERY_FAILED,
	queryRejected,
	USER_NOT_FOUND,
} from "../src/errors";
import { QUERY_TIMEOUT_MS } from "../src/handlers/askQuestions.handler";
import { MODEL, NO_ANSWER_TEXT } from "../src/services/ai.service";
import {
	CREDIT_ALLOWANCE,
	CREDIT_COST_PER_ASK,
	CREDIT_PERIOD_MS,
	type Credits,
	newUserCredits,
	toCreditColumns,
} from "../src/services/credits";
import { timeoutMessage } from "../src/services/timeout";
import { BOARD_DEFAULT_RANK, RANK_IDS } from "@repo/utils";
import { createApi, DEEPSEEK_KEY } from "./helpers/api";
import { serveClerkKeys, sessionToken } from "./helpers/clerk";
import { resetDatabase, withDatabase } from "./helpers/database";
import {
	drops,
	fails,
	MODEL_URL,
	rejects,
	says,
	serveModel,
	stalls,
	streams,
	UPSTREAM_DETAIL,
} from "./helpers/model";
import { network } from "./helpers/network";
import { HEROES, metaRow, userRow } from "./helpers/seed";

const USER = "user_test";
const FUNDED = newUserCredits(Date.now());
const SQL = `SELECT name, win_rate FROM hero_metas WHERE rank = '${BOARD_DEFAULT_RANK}' ORDER BY name LIMIT 1`;
const FORBIDDEN_SQL = "SELECT email FROM users";
const goodSql = says(JSON.stringify({ sql: SQL, explanation: "top hero" }));
const CHUNKS = ["Luo ", "Yi", "."];
const ANSWER = CHUNKS.join("");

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
	await withDatabase((db) => db.insert(usersTable).values(userRow(USER, FUNDED)));
});
afterAll(resetDatabase);

beforeEach(serveClerkKeys);

afterEach(() => vi.restoreAllMocks());

async function send(body: object, token?: string, { request } = createApi()) {
	return request("/v1/ai/ask", {
		method: "POST",
		headers: { Authorization: `Bearer ${token ?? (await sessionToken(USER))}` },
		body: JSON.stringify(body),
	});
}

async function ask(body: object, token?: string, api = createApi()) {
	const response = await send(body, token, api);
	return { status: response.status, text: await response.text() };
}

// The SQL step calls the model first, so the last call is the answer.
function answerCall() {
	const call = network.calls.filter((request) => request.url === MODEL_URL).at(-1);
	if (!call) throw new Error("The model was never called");
	return call;
}

const storedRow = () => withDatabase(async (db) => (await db.select().from(usersTable))[0]);
const storedCredits = async () => (await storedRow()).credits_remaining;
const setCredits = (credits: Credits) =>
	withDatabase((db) => db.update(usersTable).set(toCreditColumns(credits)));

describe("POST /v1/ai/ask when the model fails", () => {
	it("hides the SDK error from the SQL step and logs it in full", async () => {
		serveModel({ sql: rejects });
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "who wins most?" });

		expectNoInternals(text);
		expect({ status, body: JSON.parse(text) }).toEqual({
			status: MODEL_FAILED_STATUS,
			body: MODEL_FAILED,
		});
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
		expect({ status, body: JSON.parse(text) }).toEqual({
			status: MODEL_FAILED_STATUS,
			body: MODEL_FAILED,
		});
		expectLogged(serverLog(), garbled);
	});

	it.each(["", "  "])("counts a rejection that says %j as a model failure", async (message) => {
		serveModel({ sql: says(JSON.stringify({ error: message })) });
		captureServerLog();
		const before = await storedRow();
		const { status, text } = await ask({ question: "who wins most?" });

		expect({ status, body: JSON.parse(text) }).toEqual({
			status: MODEL_FAILED_STATUS,
			body: MODEL_FAILED,
		});
		expect(await storedRow()).toEqual(before);
	});

	it.each([
		["the model rejects the call", rejects, UPSTREAM_DETAIL],
		["the model reports an error", fails(), UPSTREAM_DETAIL],
		["the connection drops", drops(), UPSTREAM_DETAIL],
		["the answer is empty", streams(""), NO_ANSWER_TEXT],
	])(
		"answers 500 and charges nothing when the answer step ends because %s",
		async (_why, answer, cause) => {
			serveModel({ sql: goodSql, answer });
			const serverLog = captureServerLog();
			const before = await storedRow();
			const { status, text } = await ask({ question: "who wins most?" });

			expect({ status, body: JSON.parse(text) }).toEqual({
				status: MODEL_FAILED_STATUS,
				body: MODEL_FAILED,
			});
			expect(await storedRow()).toEqual(before);
			expect(serverLog()).toContain(cause);
		},
	);

	it("stops the model call when it reports an error before any text", async () => {
		serveModel({ sql: goodSql, answer: fails() });
		captureServerLog();

		await ask({ question: "who wins most?" });

		expect(answerCall().signal.aborted).toBe(true);
	});
});

describe("POST /v1/ai/ask when the answer stops part way", () => {
	afterEach(() => setCredits(FUNDED));

	it.each([
		["the model reports an error", fails],
		["the connection drops", drops],
	])(
		"ends the response, stops the model call and keeps the charge when %s",
		async (_why, reply) => {
			serveModel({ sql: goodSql, answer: reply(CHUNKS[0]) });
			const serverLog = captureServerLog();
			const before = await storedCredits();
			const { status, text } = await ask({ question: "who wins most?" });

			expect({ status, text }).toEqual({ status: 200, text: CHUNKS[0] });
			expect(answerCall().signal.aborted).toBe(true);
			expect(await storedCredits()).toBe(before - CREDIT_COST_PER_ASK);
			expect(serverLog()).toContain(UPSTREAM_DETAIL);
		},
	);

	it("stops the model call when the client goes away", async () => {
		serveModel({ sql: goodSql, answer: stalls(CHUNKS[0]) });
		const response = await send({ question: "who wins most?" });
		const reader = (response.body as ReadableStream).getReader();
		await reader.read();

		await reader.cancel();

		await vi.waitFor(() => expect(answerCall().signal.aborted).toBe(true));
	});
});

describe("POST /v1/ai/ask caching", () => {
	afterEach(() => setCredits(FUNDED));

	const QUESTIONS = ["first question", "second question"];

	// Each question's SQL selects the question, and the answer repeats whichever row came back.
	function serveEcho() {
		const asked: string[] = [];
		serveModel({
			sql: (sent) => {
				const question = sent.messages.at(-1)?.content ?? "";
				asked.push(question);
				const sql = `SELECT '${question}' AS asked`;
				return says(JSON.stringify({ sql, explanation: "x" }))();
			},
			answer: (sent) => streams(/"asked":"([^"]*)"/.exec(sent.messages[0].content)?.[1] ?? "")(),
		});
		return asked;
	}

	async function askInTurn(questions: string[]) {
		const api = createApi();
		const answers: string[] = [];
		for (const question of questions) {
			answers.push((await ask({ question }, undefined, api)).text);
		}
		return answers;
	}

	it("gives each question its own SQL, its own query and its own answer", async () => {
		const asked = serveEcho();

		expect(await askInTurn(QUESTIONS)).toEqual(QUESTIONS);
		expect(asked).toEqual(QUESTIONS);
	});

	it("asks the SQL model once for a question asked twice", async () => {
		const asked = serveEcho();
		const [question] = QUESTIONS;

		expect(await askInTurn([question, question])).toEqual([question, question]);
		expect(asked).toEqual([question]);
	});
});

describe("POST /v1/ai/ask after a failure", () => {
	it("asks the model again instead of serving a cached failure", async () => {
		let attempts = 0;
		serveModel({ sql: () => (attempts++ ? goodSql() : rejects()), answer: streams(ANSWER) });
		const api = createApi();
		const body = { question: "who wins most?" };

		expect((await ask(body, undefined, api)).status).toBe(MODEL_FAILED_STATUS);
		expect((await ask(body, undefined, api)).status).toBe(200);
	});
});

describe("POST /v1/ai/ask about a rank with no rows yet", () => {
	const rank = RANK_IDS[1];
	const rows = HEROES.map((hero) => metaRow(hero, rank));
	const [{ name }] = rows;
	const clear = () =>
		withDatabase((db) => db.delete(heroMetaDataTable).where(eq(heroMetaDataTable.rank, rank)));
	const fill = () => withDatabase((db) => db.insert(heroMetaDataTable).values(rows));
	beforeAll(clear);
	afterAll(async () => {
		await clear();
		await fill();
		await setCredits(FUNDED);
	});

	it("reads the database again once the rank has rows", async () => {
		const sql = `SELECT name FROM hero_metas WHERE rank = '${rank}'`;
		serveModel({
			sql: says(JSON.stringify({ sql, explanation: "x" })),
			answer: streams(ANSWER),
		});
		const api = createApi();
		const prompt = async () => (await answerCall().clone().text()) as string;

		await ask({ question: "who is in epic?" }, undefined, api);
		expect(await prompt()).not.toContain(name);

		await fill();
		await ask({ question: "who is in epic?" }, undefined, api);

		expect(await prompt()).toContain(name);
	});
});

describe("POST /v1/ai/ask when the database fails", () => {
	it("hides the database error and logs it in full", async () => {
		serveModel({ sql: says(JSON.stringify({ sql: FORBIDDEN_SQL, explanation: "x" })) });
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "list emails" });

		expectNoInternals(text);
		expect(text).not.toContain("users");
		expect({ status, body: JSON.parse(text) }).toEqual({ status: 500, body: QUERY_FAILED });
		expectLogged(serverLog(), "permission denied for table users");
		expect(serverLog()).toContain(FORBIDDEN_SQL);
	});
});

describe("POST /v1/ai/ask when the query outruns its limit", () => {
	afterEach(() => setCredits(FUNDED));

	const SLEEP_SECONDS = QUERY_TIMEOUT_MS / 1000 + 5;

	// The SQL is cached, so it sleeps only until a set time and the second run shows the query ran again.
	async function sqlThatSleepsOnce() {
		const [{ until }] = await withDatabase((db) =>
			db.execute<{ until: number }>(
				`SELECT extract(epoch FROM now())::float + ${QUERY_TIMEOUT_MS / 1000} AS until`,
			),
		);
		return `SELECT pg_sleep(CASE WHEN clock_timestamp() < to_timestamp(${until}) THEN ${SLEEP_SECONDS} ELSE 0 END)`;
	}

	it(
		"gives up at the limit, charges nothing and caches no failure",
		async () => {
			const slow = await sqlThatSleepsOnce();
			serveModel({
				sql: says(JSON.stringify({ sql: slow, explanation: "x" })),
				answer: streams(ANSWER),
			});
			const serverLog = captureServerLog();
			const api = createApi();
			const before = await storedRow();
			const started = performance.now();

			const first = await ask({ question: "who is slow?" }, undefined, api);

			expect(performance.now() - started).toBeLessThan(SLEEP_SECONDS * 1000);
			expect({ status: first.status, body: JSON.parse(first.text) }).toEqual({
				status: 500,
				body: QUERY_FAILED,
			});
			expect(serverLog()).toContain(timeoutMessage("SQL query", QUERY_TIMEOUT_MS));
			expect(await storedRow()).toEqual(before);

			const second = await ask({ question: "who is slow?" }, undefined, api);

			expect(second).toEqual({ status: 200, text: ANSWER });
		},
		QUERY_TIMEOUT_MS * 2,
	);
});

describe("POST /v1/ai/ask when the last credit is spent mid request", () => {
	afterEach(() => setCredits(FUNDED));

	it("answers 409 without charging and cancels the model call", async () => {
		serveModel({
			sql: async () => {
				await setCredits({ ...FUNDED, remaining: 0 });
				return goodSql();
			},
			answer: stalls(CHUNKS[0]),
		});

		const { status, text } = await ask({ question: "who?" });

		expect({ status, body: JSON.parse(text) }).toEqual({
			status: 409,
			body: CREDIT_DEDUCTION_FAILED,
		});
		expect(await storedCredits()).toBe(0);
		expect(answerCall().signal.aborted).toBe(true);
	});
});

describe("POST /v1/ai/ask when the credit cannot be written", () => {
	// NOT VALID leaves the stored row alone and makes every later update fail.
	const refuseUpdates = () =>
		withDatabase((db) =>
			db.execute("ALTER TABLE users ADD CONSTRAINT refuse_updates CHECK (false) NOT VALID"),
		);
	afterEach(() =>
		withDatabase((db) => db.execute("ALTER TABLE users DROP CONSTRAINT IF EXISTS refuse_updates")),
	);

	it("answers 500, charges nothing and stops the model call", async () => {
		serveModel({
			sql: async () => {
				await refuseUpdates();
				return goodSql();
			},
			answer: stalls(CHUNKS[0]),
		});
		const serverLog = captureServerLog();
		const before = await storedRow();

		const { status, text } = await ask({ question: "who?" });

		expectNoInternals(text);
		expect(status).toBe(500);
		expect(await storedRow()).toEqual(before);
		expect(serverLog()).toContain("refuse_updates");
		expect(answerCall().signal.aborted).toBe(true);
	});
});

describe("POST /v1/ai/ask with a bad request", () => {
	it("names each field and what is wrong with it", () => {
		const { details } = invalidRequest([
			{ code: "custom", path: ["question", 0], message: "Too short" },
			{ code: "custom", path: [], message: "Expected an object" },
		]);

		expect(details).toBe("question.0: Too short; Expected an object");
	});

	it("says which field the route refused", async () => {
		const { status, text } = await ask({ question: "" });

		expect(status).toBe(400);
		expect(JSON.parse(text).details).toContain("question:");
	});

	it("takes a question at the shared length limit and refuses a longer one", async () => {
		serveModel({ sql: says(JSON.stringify({ error: "no" })) });

		const atLimit = await ask({ question: "a".repeat(QUESTION_MAX_LENGTH) });
		const tooLong = await ask({ question: "a".repeat(QUESTION_MAX_LENGTH + 1) });

		expect(JSON.parse(atLimit.text).code).toBe("query_rejected");
		expect(JSON.parse(tooLong.text).code).toBe("invalid_request");
	});
});

describe("POST /v1/ai/ask credits", () => {
	afterEach(() => setCredits(FUNDED));

	it("answers 404 for a user with no row, without asking the model", async () => {
		const token = await sessionToken("user_without_row");
		const { status, text } = await ask({ question: "who?" }, token);

		expect({ status, body: JSON.parse(text) }).toEqual({ status: 404, body: USER_NOT_FOUND });
	});

	it("answers 402 at zero before the reset time, saying when the credits refill", async () => {
		await setCredits({ ...FUNDED, remaining: 0 });
		const { status, text } = await ask({ question: "who?" });

		expect({ status, body: JSON.parse(text) }).toEqual({
			status: 402,
			body: outOfCredits(FUNDED.resetAt),
		});
		expect(JSON.parse(text).resetAt).toBe((await storedRow()).credits_reset_at);
		expect(text).not.toMatch(/upgrade|plan/i);
	});

	it("refills and answers once the reset time has passed", async () => {
		const resetAt = Date.now() - 1;
		await setCredits({ remaining: 0, total: CREDIT_ALLOWANCE, resetAt });
		serveModel({ sql: goodSql, answer: streams(ANSWER) });
		const response = await send({ question: "who?" });
		const left = CREDIT_ALLOWANCE - CREDIT_COST_PER_ASK;

		expect(response.status).toBe(200);
		expect(await response.text()).toBe(ANSWER);
		expect(await storedRow()).toMatchObject(
			toCreditColumns({
				remaining: left,
				total: CREDIT_ALLOWANCE,
				resetAt: resetAt + CREDIT_PERIOD_MS,
			}),
		);
	});
});

describe("POST /v1/ai/ask responses", () => {
	it("streams every chunk once and in order, and charges one question", async () => {
		serveModel({ sql: goodSql, answer: streams(...CHUNKS) });
		const before = await storedCredits();
		const response = await send({ question: "who?" });

		expect(response.status).toBe(200);
		expect(response.headers.get("content-type")).toContain("text/plain");
		expect(await response.text()).toBe(ANSWER);
		expect(await storedCredits()).toBe(before - CREDIT_COST_PER_ASK);
	});

	it("reports the rate limit on a streamed answer", async () => {
		serveModel({ sql: goodSql, answer: streams(ANSWER) });
		const response = await send({ question: "who?" });
		await response.text();

		expect(response.status).toBe(200);
		expect(response.headers.get("X-RateLimit-Limit")).toBe(String(ASK_RATE_LIMIT.capacity));
		// Each call builds its own limiter, so this is the first request in the window.
		expect(response.headers.get("X-RateLimit-Remaining")).toBe(String(ASK_RATE_LIMIT.capacity - 1));
	});

	it("ignores request keys it does not know", async () => {
		serveModel({ sql: goodSql, answer: streams(ANSWER) });
		const extra = { prompt: "who?", model: "gpt-5-nano", ai: false, stream: false };
		const { status, text } = await ask({ question: "who?", ...extra });

		expect({ status, text }).toEqual({ status: 200, text: ANSWER });
	});

	it("asks the one configured model, without thinking, with the key from the binding", async () => {
		serveModel({ sql: goodSql, answer: streams(ANSWER) });
		await ask({ question: "who?" });

		const calls = network.calls.filter((request) => request.url === MODEL_URL);
		const sent = await Promise.all(
			calls.map(async (request) => {
				const body = (await request.json()) as { model: string; thinking?: unknown };
				const key = request.headers.get("Authorization");
				return { model: body.model, thinking: body.thinking, key };
			}),
		);
		const expected = {
			model: MODEL.id,
			thinking: { type: MODEL.thinking },
			key: `Bearer ${DEEPSEEK_KEY}`,
		};
		expect(sent).toEqual([expected, expected]);
	});

	it("tells the SQL model every rank it can filter on", async () => {
		serveModel({ sql: goodSql, answer: streams(ANSWER) });
		await ask({ question: "who?" });

		const sqlStep = network.calls.find((request) => request.url === MODEL_URL)!;
		const { messages } = (await sqlStep.json()) as { messages: { content: string }[] };
		expect(messages.map((message) => message.content).join()).toContain(
			`one of ${RANK_IDS.map((id) => `"${id}"`).join(", ")}`,
		);
	});

	it("sends the temperature with the SQL step and the token cap with the answer", async () => {
		serveModel({ sql: goodSql, answer: streams(ANSWER) });
		await ask({ question: "who?" });

		const calls = network.calls.filter((request) => request.url === MODEL_URL);
		const [sqlStep, answerStep] = await Promise.all(
			calls.map(
				(request) => request.json() as Promise<{ temperature?: number; max_tokens?: number }>,
			),
		);
		expect(sqlStep.temperature).toBe(MODEL.sqlTemperature);
		expect(answerStep.max_tokens).toBe(MODEL.answerMaxTokens);
	});

	it("passes on the reason the model gives for refusing a question, and logs it", async () => {
		const reason = "I only answer hero questions.";
		serveModel({ sql: says(JSON.stringify({ error: reason })) });
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "what is the weather?" });

		expect({ status, body: JSON.parse(text) }).toEqual({
			status: 400,
			body: queryRejected(reason),
		});
		expect(serverLog()).toContain(reason);
	});

	it("does not say why a token was rejected", async () => {
		const serverLog = captureServerLog();
		const { status, text } = await ask({ question: "who?" }, await sessionToken(USER, "ins_other"));

		expect(text).not.toMatch(/ins_|jwks|kid|secret/i);
		expect({ status, body: JSON.parse(text) }).toEqual({ status: 401, body: INVALID_TOKEN });
		expect(serverLog()).toContain("ins_other");
	});
});
