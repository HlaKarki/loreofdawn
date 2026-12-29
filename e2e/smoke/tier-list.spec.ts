import type { Locator, Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { TIERS, tierize } from "../../apps/web/src/features/tier-list/tierize";
import { FIXTURE_PORT } from "../lib/ports";
import { exactly, fixture, percent } from "./fixtures";
import { expect, test } from "./test";

type Row = {
	profile: {
		name: string;
		url_name: string;
		roles: { title: string }[];
		lanes: { title: string }[];
	};
	meta: { win_rate: number; ban_rate: number; pick_rate: number };
};

const TABLE = (rank: string) => `/v1/heroes/table?rank=${rank}`;

const table = (rank: string) => fixture<Row[]>("/v1/heroes/table", { rank });

const tiersOf = (rows: Row[]) =>
	tierize(
		rows.map(({ profile, meta }) => ({
			name: profile.name,
			urlName: profile.url_name,
			winRate: meta.win_rate,
			banRate: meta.ban_rate,
			pickRate: meta.pick_rate,
		})),
	);

const tier = (page: Page, name: string) => page.getByRole("region", { name: `${name} tier` });

const heroLinks = (within: Page | Locator) => within.locator('a[href^="/heroes/"]');

const hrefs = async (links: Locator) =>
	(await links.evaluateAll((all) => all.map((link) => link.getAttribute("href") ?? ""))).map(
		decodeURIComponent,
	);

const expectTiers = async (page: Page, rows: Row[], rank: string) => {
	const entries = tiersOf(rows);
	expect(await hrefs(heroLinks(page))).toHaveLength(rows.length);
	for (const name of TIERS) {
		expect(await hrefs(heroLinks(tier(page, name))), `${name} tier`).toEqual(
			entries
				.filter((entry) => entry.tier === name)
				.map((entry) => `/heroes/${entry.hero.urlName}?rank=${rank}`),
		);
	}
};

const filter = (page: Page, param: "role" | "lane", name: string) =>
	page.getByRole("list", { name: `Filter by ${param}` }).getByRole("link", { name, exact: true });

const namesWith = (rows: Row[], role: string, lane?: string) =>
	rows
		.filter(
			({ profile }) =>
				profile.roles.some((r) => r.title.toLowerCase() === role) &&
				(!lane || profile.lanes.some((l) => l.title === lane)),
		)
		.map(({ profile }) => `/heroes/${profile.url_name}?rank=glory`)
		.sort();

test.describe("tier list in the server HTML", () => {
	test.use({ javaScriptEnabled: false });

	for (const rank of ["glory", "overall"]) {
		test(`links every hero once, in its ${rank} tier`, async ({ page, expectApiRoutes }) => {
			expectApiRoutes(TABLE(rank));
			const rows = table(rank);

			await page.goto(`/tier-list?rank=${rank}`);
			await expect(
				page.getByRole("heading", { level: 1, name: "Mobile Legends Tier List" }),
			).toBeVisible();
			await expectTiers(page, rows, rank);
			await expect(page.getByText("plus 0.05 times its ban rate")).toBeVisible();
			await expect(page.getByText("one with a win rate under 50%, cannot be in S")).toBeVisible();
		});
	}

	test("shows the win rate and the rarely picked mark", async ({ page, expectApiRoutes }) => {
		expectApiRoutes(TABLE("overall"));
		const rows = table("overall");
		const rare = rows.filter(({ meta }) => meta.pick_rate < 0.003);
		const edith = rows.find(({ profile }) => profile.url_name === "edith")!;

		await page.goto("/tier-list?rank=overall");
		await expect(page.locator('a[href="/heroes/edith?rank=overall"]')).toContainText(
			percent(edith.meta.win_rate),
		);
		await expect(heroLinks(page).filter({ hasText: "rarely picked" })).toHaveCount(rare.length);
		await expect(heroLinks(tier(page, "S")).filter({ hasText: "rarely picked" })).toHaveCount(0);
	});

	test("follows a filter link without JavaScript", async ({ page, expectApiRoutes }) => {
		expectApiRoutes(TABLE("glory"));

		await page.goto("/tier-list");
		await filter(page, "role", "Tank").click();
		await expect(page).toHaveURL(/\/tier-list\?role=tank$/);
		expect((await hrefs(heroLinks(page))).sort()).toEqual(namesWith(table("glory"), "tank"));
	});

	test("matches the filters in the URL whatever their capitals", async ({
		page,
		expectApiRoutes,
	}) => {
		expectApiRoutes(TABLE("glory"));

		await page.goto("/tier-list?role=Tank&lane=ROAM");
		expect((await hrefs(heroLinks(page))).sort()).toEqual(
			namesWith(table("glory"), "tank", "Roam"),
		);
		await expect(filter(page, "role", "Tank")).toHaveAttribute("aria-current", /.+/);
		await expect(filter(page, "lane", "Roam")).toHaveAttribute("aria-current", /.+/);
		await expect(filter(page, "role", "All roles")).not.toHaveAttribute("aria-current", /.+/);
	});
});

test("tier list names itself and keeps one canonical url", async ({ request, expectApiRoutes }) => {
	expectApiRoutes(TABLE("glory"), TABLE("overall"), "/v1/heroes?limit=500", "/v1/wikis");

	for (const path of [
		"/tier-list",
		"/tier-list?rank=overall&role=tank&lane=roam",
		"/tier-list?rank=1&role=2&utm_source=x",
	]) {
		const response = await request.get(path, { maxRedirects: 0 });
		expect(response.status(), path).toBe(200);
		const html = await response.text();
		expect(html, path).toContain("<title>Mobile Legends Tier List | Lore of Dawn</title>");
		expect(html, path).toContain('<link rel="canonical" href="https://loreofdawn.com/tier-list"/>');
		expect(html, path).toMatch(/<meta name="description" content="Mobile Legends tier list/);
	}
	const sitemap = await (await request.get("/sitemap.xml")).text();
	expect(sitemap).toContain("<loc>https://loreofdawn.com/tier-list</loc>");
});

test("tier list filters by role and lane from the URL", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(TABLE("glory"));
	const rows = table("glory");
	const both = namesWith(rows, "tank", "Roam");

	await page.goto("/tier-list");
	await page.waitForLoadState("networkidle");
	await filter(page, "role", "Tank").click();
	await expect(page).toHaveURL(/[?&]role=tank/);
	await expect(filter(page, "role", "Tank")).toHaveAttribute("aria-current", /.+/);
	await expect(heroLinks(page)).toHaveCount(namesWith(rows, "tank").length);
	await filter(page, "lane", "Roam").click();
	await expect(page).toHaveURL(/\/tier-list\?role=tank&lane=roam$/);
	await expect(heroLinks(page)).toHaveCount(both.length);
	expect((await hrefs(heroLinks(page))).sort()).toEqual(both);

	await page.reload();
	await expect(heroLinks(page)).toHaveCount(both.length);
	await filter(page, "role", "All roles").click();
	await filter(page, "lane", "All lanes").click();
	await expect(page).toHaveURL(/\/tier-list$/);
	await expect(heroLinks(page)).toHaveCount(rows.length);
});

test("tier list says when no hero has both filters", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(TABLE("glory"));
	const rows = table("glory");
	expect(namesWith(rows, "marksman", "Roam")).toHaveLength(0);

	await page.goto("/tier-list?role=marksman&lane=roam");
	await page.waitForLoadState("networkidle");
	await expect(heroLinks(page)).toHaveCount(0);
	await page.getByRole("link", { name: "Clear filters" }).click();
	await expect(heroLinks(page)).toHaveCount(rows.length);
	await expect(page).toHaveURL(/\/tier-list$/);
});

const rankSelector = (page: Page) =>
	page.getByRole("combobox").filter({ hasText: /^(Overall|Glory)$/ });

test("tier list keeps the saved rank when a filter is tapped while it loads", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(TABLE("glory"), TABLE("overall"));
	await page.addInitScript(() => localStorage.setItem("stats-rank-preference", "overall"));
	const held = Promise.withResolvers<void>();
	await page.route(`**${TABLE("overall")}`, async (route) => {
		await held.promise;
		await route.fallback();
	});

	await page.goto("/tier-list");
	await expect(page).toHaveURL(/\/tier-list\?rank=overall$/);
	await filter(page, "role", "Tank").click();
	await expect(page).toHaveURL(/role=tank/);
	held.resolve();

	await expect(page).toHaveURL(/\/tier-list\?rank=overall&role=tank$/);
	await expect(rankSelector(page)).toHaveText("Overall");
	await expect(page.locator('main a[href$="?rank=glory"]')).toHaveCount(0);
	await expect(page.locator('main a[href$="?rank=overall"]').first()).toBeVisible();
});

test("tier list adds no rank on a filter tap after going back to the default", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(TABLE("glory"), TABLE("overall"));

	await page.goto("/tier-list");
	await page.waitForLoadState("networkidle");
	await rankSelector(page).click();
	await page.getByRole("option", { name: "Overall" }).click();
	await expect(page).toHaveURL(/\/tier-list\?rank=overall$/);
	await page.goBack();
	await expect(rankSelector(page)).toHaveText("Glory");

	await filter(page, "role", "Tank").click();
	await expect(heroLinks(page)).toHaveCount(namesWith(table("glory"), "tank").length);
	await page.waitForLoadState("networkidle");
	await expect(page).toHaveURL(/\/tier-list\?role=tank$/);
	await expect(rankSelector(page)).toHaveText("Glory");
});

test("tier list changes rank and keeps the filter", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(TABLE("glory"), TABLE("overall"));
	const overall = table("overall");

	await page.goto("/tier-list?role=tank");
	await page.waitForLoadState("networkidle");
	await rankSelector(page).click();
	await page.getByRole("option", { name: "Overall" }).click();
	await expect(page).toHaveURL(/\/tier-list\?role=tank&rank=overall$/);
	await expect(page.locator('main a[href$="?rank=glory"]')).toHaveCount(0);
	expect(await hrefs(heroLinks(page))).toEqual(
		tiersOf(overall)
			.filter((entry) =>
				overall
					.find(({ profile }) => profile.url_name === entry.hero.urlName)!
					.profile.roles.some((role) => role.title.toLowerCase() === "tank"),
			)
			.map((entry) => `/heroes/${entry.hero.urlName}?rank=overall`),
	);
});

test("tier list opens from the header", async ({ page, expectApiRoutes }) => {
	expectApiRoutes("/v1/wikis", TABLE("glory"));

	await page.goto("/lores");
	await page.waitForLoadState("networkidle");
	const toggle = page.getByRole("button", { name: "Toggle navigation" });
	if (await toggle.isVisible()) await toggle.click();
	await page
		.getByRole("navigation")
		.getByRole("link", { name: exactly("Tier List") })
		.click();
	await expect(page).toHaveURL(/\/tier-list$/);
	await expect(heroLinks(page)).toHaveCount(table("glory").length);
});

test("tier list shows the error page when the table fails", async ({
	request,
	expectApiRoutes,
}) => {
	expectApiRoutes(TABLE("glory"));
	await request.get(`http://127.0.0.1:${FIXTURE_PORT}/__answer`, {
		params: { route: TABLE("glory"), with: "500" },
	});

	const response = await request.get("/tier-list");
	const html = await response.text();
	expect(response.status()).toBe(500);
	expect(html).toContain("Something went wrong!");
	expect(html).not.toContain('href="/heroes/');
});

test("tier list screenshots", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes(TABLE("glory"));

	await page.goto("/tier-list");
	await page.waitForLoadState("networkidle");
	await page.screenshot({
		path: fileURLToPath(
			new URL(`../screenshots/tier-list-${info.project.name}.png`, import.meta.url),
		),
		fullPage: true,
		animations: "disabled",
	});
});
