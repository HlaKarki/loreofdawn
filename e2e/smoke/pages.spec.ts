import type { Page, TestInfo } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { exactly, fixture } from "./fixtures";
import { expect, test } from "./test";

type Hero = { profile: { name: string }; meta: { ban_rate: number } };
type Wiki = { hero: string; metadata: { wordCount: number } };

const topBanned = (heroes: Hero[]): string =>
	[...heroes].sort((a, b) => b.meta.ban_rate - a.meta.ban_rate)[0].profile.name;

const open = async (page: Page, path: string) => {
	const response = await page.goto(path);
	expect(response?.status()).toBe(200);
};

const screenshot = async (page: Page, name: string, info: TestInfo) => {
	await page.waitForLoadState("networkidle");
	await page.screenshot({
		path: fileURLToPath(
			new URL(`../screenshots/${name}-${info.project.name}.png`, import.meta.url),
		),
		fullPage: true,
		animations: "disabled",
	});
};

test("home shows meta stats and finds a hero", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes(
		"/v1/heroes?include=meta&limit=100",
		"/v1/heroes?include=meta&limit=200&rank=glory",
		"/v1/heroes/meta?name=all&rank=glory",
	);
	const heroes = fixture<Hero[]>("/v1/heroes", { limit: "100", include: "meta" });
	const glory = fixture<Hero[]>("/v1/heroes", { limit: "200", include: "meta", rank: "glory" });

	await open(page, "/");
	await expect(page.getByText(`Explore ${heroes.length}+ heroes`)).toBeVisible();
	await expect(page.getByRole("link", { name: /Most Banned/ })).toContainText(topBanned(glory), {
		ignoreCase: true,
	});

	const search = page.getByPlaceholder("Search heroes by name...");
	await search.click();
	await search.pressSequentially("Edith");
	await expect(page.getByRole("dialog").getByRole("button", { name: /Edith/ })).toBeVisible();
	await screenshot(page, "home", info);
});

test("heroes lists every hero", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes("/v1/heroes?include=meta&limit=200");
	const heroes = fixture<Hero[]>("/v1/heroes", { limit: "200", include: "meta" });

	await open(page, "/heroes");
	await expect(page.getByText(`Showing ${heroes.length} of ${heroes.length} heroes`)).toBeVisible();
	await expect(page.getByRole("heading", { name: "Edith", exact: true })).toBeVisible();
	await screenshot(page, "heroes", info);
});

test("hero detail shows the hero", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes("/v1/heroes/edith/overall");
	await open(page, "/heroes/edith");
	await expect(page.getByRole("heading", { level: 1, name: exactly("Edith") })).toBeVisible();
	await screenshot(page, "hero-edith", info);
});

test("lores lists stories and searches them", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes("/v1/wikis");
	const wikis = fixture<Wiki[]>("/v1/wikis");
	const longest = [...wikis].sort((a, b) => b.metadata.wordCount - a.metadata.wordCount)[0];

	await open(page, "/lores");
	await expect(page.getByText(`Showing 12 of ${wikis.length} lores`)).toBeVisible();
	await expect(
		page.getByRole("heading", { level: 3, name: exactly(longest.hero) }).first(),
	).toBeVisible();
	await screenshot(page, "lores", info);

	const search = page.getByRole("textbox", { name: "Search lore" });
	await search.click();
	await search.pressSequentially("Edith");
	await expect(page.getByRole("heading", { name: "Search Results" })).toBeVisible();
	await expect(page.getByRole("heading", { level: 3, name: exactly("Edith") })).toBeVisible();
});

test("lore detail shows the backstory", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes("/v1/heroes/assets/edith", "/v1/wikis/edith");
	await open(page, "/lores/edith");
	await expect(page.getByRole("heading", { level: 1, name: exactly("Edith") })).toBeVisible();
	await expect(page.getByRole("heading", { name: "Backstory" })).toBeVisible();
	await expect(page.getByText("Created by the Ancient Ones").first()).toBeVisible();
	await screenshot(page, "lore-edith", info);
});

test("meta shows the current picks", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes(
		"/v1/community/posts?type=hot",
		"/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=glory&sort=-win_rate,pick_rate",
		"/v1/heroes?include=meta&limit=3&rank=glory&sort=-ban_rate,-win_rate,-pick_rate",
		"/v1/heroes/quadrant_data?rank=glory",
		"/v1/heroes/stats_by_role?rank=glory",
	);
	const picks = fixture<Hero[]>("/v1/heroes", {
		limit: "3",
		sort: "-ban_rate,-win_rate,-pick_rate",
		include: "meta",
		rank: "glory",
	});

	await open(page, "/meta");
	await expect(page.getByRole("heading", { name: "Meta Picks" })).toBeVisible();
	await expect(
		page.getByRole("heading", { level: 2, name: exactly(picks[0].profile.name) }).first(),
	).toBeVisible();
	await screenshot(page, "meta", info);
});

test("stats ranks heroes by ban rate", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes("/v1/heroes/table?rank=glory");
	const rows = fixture<Hero[]>("/v1/heroes/table", { rank: "glory" });

	await open(page, "/stats");
	await expect(page.getByRole("heading", { level: 1, name: /Hero\s+Statistics/ })).toBeVisible();
	await expect(
		page
			.getByRole("table")
			.getByText(exactly(topBanned(rows)))
			.first(),
	).toBeVisible();
	await screenshot(page, "stats", info);
});
