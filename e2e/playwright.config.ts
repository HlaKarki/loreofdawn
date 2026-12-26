import { defineConfig } from "@playwright/test";
import { FIXTURE_PORT, SITE_PORT } from "./lib/ports";

const vite = "./node_modules/.bin/vite";

export default defineConfig({
	testDir: "./smoke",
	outputDir: "./test-results",
	forbidOnly: Boolean(process.env.CI),
	// The fixture server keeps one shared list of unmatched requests.
	workers: 1,
	reporter: [["list"], ["html", { outputFolder: "./playwright-report", open: "never" }]],
	use: {
		baseURL: `http://127.0.0.1:${SITE_PORT}`,
		serviceWorkers: "block",
		trace: "retain-on-failure",
	},
	projects: [
		{ name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
		{
			name: "mobile",
			use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
		},
	],
	webServer: [
		{
			command: "bun e2e/fixture-server.ts",
			cwd: "..",
			url: `http://127.0.0.1:${FIXTURE_PORT}/__health`,
			reuseExistingServer: false,
		},
		{
			// Calls vite directly because `bun run` would load apps/web/.env.
			command: `${vite} build --mode e2e && ${vite} preview --mode e2e --host 127.0.0.1 --port ${SITE_PORT} --strictPort`,
			cwd: "../apps/web",
			url: `http://127.0.0.1:${SITE_PORT}/manifest.webmanifest`,
			reuseExistingServer: false,
			timeout: 180_000,
		},
	],
});
