import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { FIXTURE_PORT } from "../lib/ports";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

const wrangler = (path: string) => ts.parseConfigFileTextToJson(path, read(path)).config;

describe("smoke site config", () => {
	it("runs on the same Workers runtime settings as the real site", () => {
		const real = wrangler("../../apps/web/wrangler.jsonc");
		const smoke = wrangler("../site/wrangler.jsonc");
		expect(smoke.compatibility_date).toBe(real.compatibility_date);
		expect(smoke.compatibility_flags).toEqual(real.compatibility_flags);
	});

	it("points the site at the fixture server", () => {
		expect(read("../site/.env.e2e")).toContain(
			`VITE_SERVER_URL=http://127.0.0.1:${FIXTURE_PORT}\n`,
		);
	});
});
