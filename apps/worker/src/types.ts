export type Bindings = {
	HYPERDRIVE: Hyperdrive;
	HYPERDRIVE_READONLY: Hyperdrive;
	KV: KVNamespace;
	RateLimiter: DurableObjectNamespace;
	DEEPSEEK_API_KEY: string;
	CLERK_SECRET_KEY: string;
	CLERK_WEBHOOK_SECRET: string;
	ML_BASE_URL: string;
	ML_FIRST_ID: string;
	ML_SECOND_ID_HERO: string;
	ML_SECOND_ID_MATCHUP: string;
	ML_SECOND_ID_META: string;
	ML_SECOND_ID_GRAPH: string;
	SYNC_SECRET_TOKEN: string;
};

export type Env = {
	Bindings: Bindings;
};

export type AuthedEnv = Env & {
	Variables: { clerkUserId: string };
};
