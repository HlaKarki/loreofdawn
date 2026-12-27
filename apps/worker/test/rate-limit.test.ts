import { usersTable } from "@repo/database";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ASK_RATE_LIMIT } from "../src/durable-objects/rateLimitBucket";
import { RATE_LIMITED } from "../src/errors";
import { newUserCredits } from "../src/services/credits";
import { createApi } from "./helpers/api";
import { serveClerkKeys, sessionToken } from "./helpers/clerk";
import { resetDatabase, withDatabase } from "./helpers/database";
import { userRow } from "./helpers/seed";

const { capacity, windowSeconds } = ASK_RATE_LIMIT;
// Out of credits, so an allowed request stops at 402 without calling the model.
const WITH_ROW = { userId: "user_limited", allowed: 402 };
const WITHOUT_ROW = { userId: "user_without_row", allowed: 404 };
// The router decodes these before matching, so all three reach /ask.
const SPELLINGS = ["/v1/ai/ask", "/v1/ai/%61sk", "/v1/ai/a%73k"];

beforeAll(async () => {
	const credits = { ...newUserCredits(Date.now()), remaining: 0 };
	await withDatabase((db) => db.insert(usersTable).values(userRow(WITH_ROW.userId, credits)));
});
afterAll(resetDatabase);

beforeEach(() => {
	// A stopped clock keeps the bucket from refilling while the requests run.
	vi.useFakeTimers({ toFake: ["Date"] });
	serveClerkKeys();
});
afterEach(() => vi.useRealTimers());

async function ask({ request }: ReturnType<typeof createApi>, userId: string, path = SPELLINGS[0]) {
	return request(path, {
		method: "POST",
		headers: { Authorization: `Bearer ${await sessionToken(userId)}` },
		body: JSON.stringify({ question: "who?" }),
	});
}

async function spendTheLimit(api: ReturnType<typeof createApi>, userId: string) {
	const statuses: number[] = [];
	for (let sent = 0; sent < capacity; sent++) statuses.push((await ask(api, userId)).status);
	return statuses;
}

describe("the /ask rate limit", () => {
	it.each([
		["a row", WITH_ROW],
		["no row", WITHOUT_ROW],
	])("stops the request after the limit for a user with %s", async (_case, user) => {
		const api = createApi();

		expect(await spendTheLimit(api, user.userId)).toEqual(Array(capacity).fill(user.allowed));
		const limited = await ask(api, user.userId);

		expect({ status: limited.status, body: await limited.json() }).toEqual({
			status: 429,
			body: RATE_LIMITED,
		});
		expect(limited.headers.get("X-RateLimit-Limit")).toBe(String(capacity));
		expect(limited.headers.get("X-RateLimit-Policy")).toContain(`window=${windowSeconds}s`);
	});

	it("allows one more request once the window has refilled one", async () => {
		const api = createApi();
		await spendTheLimit(api, WITH_ROW.userId);

		vi.setSystemTime(Date.now() + (windowSeconds * 1000) / capacity);

		expect((await ask(api, WITH_ROW.userId)).status).toBe(WITH_ROW.allowed);
		expect((await ask(api, WITH_ROW.userId)).status).toBe(429);
	});

	it("counts every spelling of the path against the same limit", async () => {
		const api = createApi();

		const statuses: number[] = [];
		for (let sent = 0; sent <= capacity; sent++) {
			const path = SPELLINGS[sent % SPELLINGS.length];
			statuses.push((await ask(api, WITH_ROW.userId, path)).status);
		}

		expect(statuses).toEqual([...Array(capacity).fill(WITH_ROW.allowed), 429]);
	});

	it("counts each user separately", async () => {
		const api = createApi();
		await spendTheLimit(api, WITH_ROW.userId);

		expect((await ask(api, WITHOUT_ROW.userId)).status).toBe(WITHOUT_ROW.allowed);
	});

	it("turns away a request with no token before the limiter", async () => {
		const limiter = { idFromName: vi.fn(), get: vi.fn() };
		const { request } = createApi({
			RateLimiter: limiter as unknown as DurableObjectNamespace,
		});

		const response = await request("/v1/ai/ask", { method: "POST", body: "{}" });

		expect(response.status).toBe(401);
		expect(limiter.idFromName).not.toHaveBeenCalled();
	});
});
