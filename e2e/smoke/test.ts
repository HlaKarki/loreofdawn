import { test as base, expect } from "@playwright/test";
import { FIXTURE_PORT } from "../lib/ports";

// The fake publishable key in e2e/site/.env.e2e decodes to this host.
const CLERK_HOST = "clerk.e2e.invalid";
const ANALYTICS_HOST = "assets.onedollarstats.com";
const PIXEL = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGN4+fLlfwAJpgPNDBKPRAAAAABJRU5ErkJggg==",
	"base64",
);

const FIXTURES = `http://127.0.0.1:${FIXTURE_PORT}`;

export const test = base.extend<{ expectApiRoutes: (...labels: string[]) => void }>({
	expectApiRoutes: [
		async ({ context, page, request }, use) => {
			const problems: string[] = [];
			let expected: string[] | undefined;
			await request.get(`${FIXTURES}/__reset`);

			await context.route("**/*", (route) => {
				const url = new URL(route.request().url());
				if (url.hostname === "127.0.0.1") return route.continue();
				if (url.hostname === CLERK_HOST) return route.abort();
				if (url.hostname === ANALYTICS_HOST) {
					return route.fulfill({ contentType: "text/javascript", body: "" });
				}
				if (route.request().resourceType() === "image") {
					return route.fulfill({ contentType: "image/png", body: PIXEL });
				}
				problems.push(`outside request: ${url.href}`);
				return route.abort();
			});

			page.on("console", (message) => {
				if (message.type() !== "error") return;
				const source = message.location().url;
				const isBlockedClerkScript =
					message.text() === "Failed to load resource: net::ERR_FAILED" &&
					source.startsWith(`https://${CLERK_HOST}/`);
				if (!isBlockedClerkScript) problems.push(`console: ${message.text()} (${source})`);
			});
			page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));

			await use((...labels) => {
				expected = [...labels].sort();
			});

			const response = await request.get(`${FIXTURES}/__unmatched`);
			const unmatched = (await response.json()) as string[];
			expect.soft(unmatched, "requests with no fixture").toEqual([]);
			expect.soft(problems, "console errors and outside requests").toEqual([]);
			expect(expected, "the test must declare its API routes").toBeDefined();
			await page.waitForLoadState("networkidle");
			await expect
				.poll(
					async () => {
						const served = await request.get(`${FIXTURES}/__served`);
						return [...new Set((await served.json()) as string[])].sort();
					},
					{ message: "API routes the page requested" },
				)
				.toEqual(expected);
		},
		{ auto: true },
	],
});

export { expect };
