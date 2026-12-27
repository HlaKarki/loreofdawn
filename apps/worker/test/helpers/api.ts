import { RateLimitBucket } from "../../src/durable-objects/rateLimitBucket";
import { app } from "../../src/index";
import type { Bindings } from "../../src/types";
import { databaseUrl } from "./database";
import { MemoryKv } from "./memory-kv";
import { asReadonlyUser } from "./readonly-role";

export const SYNC_TOKEN = "fake-sync-token";
export const DEEPSEEK_KEY = "fake-deepseek-key";
const ML_BASE_URL = "https://ml.test/";
const ML_FIRST_ID = "first";
export const ML_URL_PREFIX = `${ML_BASE_URL}${ML_FIRST_ID}/`;
export const HERO_NOT_FOUND = { status: 404, body: { error: "Hero not found" } };

function memoryBucket() {
	const values = new Map<string, unknown>();
	const storage = {
		get: async (key: string) => values.get(key),
		put: async (key: string, value: unknown) => void values.set(key, value),
	};
	return new RateLimitBucket({ storage } as unknown as DurableObjectState, {} as never);
}

function memoryRateLimiter() {
	const buckets = new Map<string, RateLimitBucket>();
	return {
		idFromName: (name: string) => name,
		get: (name: string) => {
			const bucket = buckets.get(name) ?? memoryBucket();
			buckets.set(name, bucket);
			return { fetch: () => bucket.fetch() };
		},
	};
}

function createEnv(kv: MemoryKv, overrides: Partial<Bindings> = {}): Bindings {
	return {
		HYPERDRIVE: { connectionString: databaseUrl } as unknown as Hyperdrive,
		HYPERDRIVE_READONLY: {
			connectionString: asReadonlyUser(databaseUrl),
		} as unknown as Hyperdrive,
		KV: kv as unknown as KVNamespace,
		RateLimiter: memoryRateLimiter() as unknown as DurableObjectNamespace,
		DEEPSEEK_API_KEY: DEEPSEEK_KEY,
		CLERK_SECRET_KEY: "sk_test_fake",
		CLERK_WEBHOOK_SECRET: "fake-clerk-webhook-secret",
		ML_BASE_URL,
		ML_FIRST_ID,
		ML_SECOND_ID_HERO: "hero",
		ML_SECOND_ID_MATCHUP: "matchup",
		ML_SECOND_ID_META: "meta",
		ML_SECOND_ID_GRAPH: "graph",
		SYNC_SECRET_TOKEN: SYNC_TOKEN,
		...overrides,
	};
}

export function createContext(): ExecutionContext {
	return {
		waitUntil: () => {},
		passThroughOnException: () => {},
		props: {},
	} as unknown as ExecutionContext;
}

export function createApi(overrides: Partial<Bindings> = {}) {
	const kv = new MemoryKv();
	const env = createEnv(kv, overrides);

	const fetch = async (request: Request) => app.fetch(request, env, createContext());
	const request = (path: string, init?: RequestInit) =>
		fetch(new Request(`https://api.test${path}`, init));
	const get = async (path: string) => {
		const response = await request(path);
		return { status: response.status, body: (await response.json()) as unknown };
	};

	return { env, kv, fetch, request, get };
}
