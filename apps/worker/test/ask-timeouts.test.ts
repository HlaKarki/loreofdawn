import { inspect } from "node:util";
import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb } from "../src/db";
import { AiService } from "../src/services/ai.service";
import { DbService } from "../src/services/db.service";
import { timeoutMessage } from "../src/services/timeout";
import { DEEPSEEK_KEY } from "./helpers/api";
import { databaseUrl } from "./helpers/database";
import { neverAnswers, neverSends, pausesAfter, serveModel, says } from "./helpers/model";
import { asReadonlyUser } from "./helpers/readonly-role";

const LIMIT_MS = 100;
const PAST_LIMIT_MS = LIMIT_MS * 3;
const SLEEP_SECONDS = 3;

const unused = says("unused");
const aiService = new AiService(DEEPSEEK_KEY);
const readonlyDb = () => createDb(asReadonlyUser(databaseUrl));

let errors: string[] = [];
beforeEach(() => {
	errors = [];
	vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
		errors.push(args.map((arg) => (typeof arg === "string" ? arg : inspect(arg))).join(" "));
	});
});
afterEach(() => vi.restoreAllMocks());

describe("a SQL query with no answer", () => {
	it("gives up after the limit, says so, and closes the client", async () => {
		const db = readonlyDb();
		const started = performance.now();

		const result = await DbService.executeSqlQuery(
			`SELECT pg_sleep(${SLEEP_SECONDS})`,
			db,
			LIMIT_MS,
		);

		expect(performance.now() - started).toBeLessThan((SLEEP_SECONDS * 1000) / 2);
		const message = timeoutMessage("SQL query", LIMIT_MS);
		expect(result).toEqual({ error: new Error(message) });
		expect(errors.join()).toContain(message);
		await expect(db.execute(sql`SELECT 1`)).rejects.toMatchObject({
			cause: { code: "CONNECTION_ENDED" },
		});
	});

	it("leaves the client open after a query that finishes in time", async () => {
		const db = readonlyDb();

		await DbService.executeSqlQuery("SELECT 1", db, LIMIT_MS);
		await new Promise((resolve) => setTimeout(resolve, PAST_LIMIT_MS));

		await expect(db.execute(sql`SELECT 1 AS one`)).resolves.toEqual([{ one: 1 }]);
		await db.$client.end();
	});
});

describe("SQL generation with no answer", () => {
	it("gives up after the limit as a model failure and says so", async () => {
		serveModel({ sql: neverAnswers });

		const result = await aiService.generateSqlQuery("/test", "who?", "", LIMIT_MS);

		expect(result).toMatchObject({ code: "model_failed" });
		expect(errors.join()).toContain(timeoutMessage("SQL generation", LIMIT_MS));
	});
});

describe("an answer with no first text", () => {
	it.each([
		["the model never answers", neverAnswers],
		["the stream opens and sends nothing", neverSends],
	])("gives up after the limit when %s, and says so", async (_case, answer) => {
		serveModel({ sql: unused, answer });

		const stream = await aiService.startAnswer("/test", "system", "who?", LIMIT_MS);

		expect(stream).toBeUndefined();
		expect(errors.join()).toContain(timeoutMessage("first answer text", LIMIT_MS));
	});

	it("does not cut an answer whose first text arrived in time", async () => {
		serveModel({ sql: unused, answer: pausesAfter("Luo ", PAST_LIMIT_MS, "Yi.") });

		const stream = await aiService.startAnswer("/test", "system", "who?", LIMIT_MS);

		expect(await new Response(stream?.pipeThrough(new TextEncoderStream())).text()).toBe("Luo Yi.");
		expect(errors).toEqual([]);
	});
});
