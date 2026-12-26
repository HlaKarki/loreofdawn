// `wrangler types` only sees this secret where .dev.vars exists, so declare it for fresh clones.
declare namespace Cloudflare {
	interface Env {
		CLERK_SECRET_KEY: string;
	}
}
