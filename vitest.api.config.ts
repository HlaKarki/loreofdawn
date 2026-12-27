import { join } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		alias: [{ find: /^@\//, replacement: join(import.meta.dirname, "apps/worker/src/") }],
	},
	test: {
		include: ["apps/worker/test/**/*.test.ts"],
		globalSetup: "apps/worker/test/global-setup.ts",
		setupFiles: "apps/worker/test/setup.ts",
		// Every file resets the one shared database.
		fileParallelism: false,
		sequence: { shuffle: true },
		silent: "passed-only",
		// The app opens a client per request and never closes it, so idle ones must drop quickly.
		env: { PGIDLE_TIMEOUT: "0.1" },
	},
});
