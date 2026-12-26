import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		include: ["e2e/unit/**/*.test.ts", "apps/web/src/**/*.test.ts"],
	},
});
