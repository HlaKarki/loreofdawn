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
		// The app never closes its clients, so postgres.js reads this env variable to drop idle ones fast.
		env: { PGIDLE_TIMEOUT: "0.1" },
	},
});
