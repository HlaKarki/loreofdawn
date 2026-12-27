import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		include: ["e2e/unit/**/*.test.ts", "apps/web/src/**/*.test.{ts,tsx}"],
	},
});
