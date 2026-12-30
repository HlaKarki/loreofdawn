import type { Page, TestInfo } from "@playwright/test";
import { fileURLToPath } from "node:url";
import {
	exactly,
	fixture,
	monthDay,
	percent,
	slugName,
	today,
	BOARD_LABEL,
	DEFAULT_LABEL,
	RANK_NAME,
} from "./fixtures";
import { expect, test } from "./test";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK } from "../../packages/utils/src/ranks";

type Hero = {
	profile: { name: string; url_name: string };
	meta: { ban_rate: number; win_rate: number; pick_rate: number };
};
type HeroDetail = {
	meta: { win_rate: number };
	profile: {
		skills: { name: string }[];
		relation: { strong_against: { heroes: { name: string }[] }[] };
	};
	matchups: { most_compatible: { name: string }[] };
	graph: { trend_start: string; trend_end: string };
};
type Wiki = {
	hero: string;
	urlName: string;
	metadata: { wordCount: number; epicnessScore: number };
};
type WikiDetail = {
	metadata: { openingLine: string; relationships: { allies: string[] } };
	sections: {
		profile: { markdown: string };
		story: { markdown: string };
		side_story: { chapters: { title: string; content: { markdown: string } }[] };
		trivia: { markdown: string }[];
	};
};
type RoleStats = {
	data: {
		role: string;
		averageWinRate: number;
		averagePickRate: number;
		averageBanRate: number;
		heroCount: string;
	}[];
};
type QuadrantPoint = { winRate: number | null; pickRate: number | null };

const topBanned = (heroes: Hero[]): string =>
	[...heroes].sort((a, b) => b.meta.ban_rate - a.meta.ban_rate)[0].profile.name;

const firstQuotation = (texts: string[]): string => {
	const found = texts.join("\n").match(/"[^"\n]+"/);
	if (!found) throw new Error("the fixture has no double quoted text");
	return found[0];
};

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

const sectionWith = (page: Page, level: number, name: string) =>
	page.locator("section").filter({ has: page.getByRole("heading", { level, name }) });

const card = (page: Page, title: string) =>
	page.locator('[data-slot="card"]').filter({ has: page.getByText(title, { exact: true }) });

test("home shows meta stats and finds a hero", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes(
		"/v1/heroes?include=meta&limit=500",
		`/v1/heroes?include=meta&limit=500&rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/meta?name=all&rank=${BOARD_DEFAULT_RANK}`,
		"/v1/wikis/names",
	);
	const heroes = fixture<Hero[]>("/v1/heroes", { limit: "500", include: "meta" });
	const board = fixture<Hero[]>("/v1/heroes", {
		limit: "500",
		include: "meta",
		rank: BOARD_DEFAULT_RANK,
	});
	const heroOfTheDay = heroes[today() % heroes.length];

	await open(page, "/");
	await expect(page.getByText(`Explore ${heroes.length}+ heroes`)).toBeVisible();
	await expect(page.getByRole("link", { name: /Most Banned/ })).toContainText(topBanned(board), {
		ignoreCase: true,
	});

	const featured = page
		.locator("section")
		.filter({ has: page.getByText("Hero of the Day", { exact: true }) })
		.last();
	await expect(
		featured.getByRole("heading", { level: 2, name: exactly(heroOfTheDay.profile.name) }),
	).toBeVisible();
	await expect(featured).toContainText(percent(heroOfTheDay.meta.win_rate));
	await expect(featured.getByRole("link", { name: "View Hero" })).toHaveAttribute(
		"href",
		`/heroes/${heroOfTheDay.profile.url_name}`,
	);

	const quickAccess = sectionWith(page, 2, "Explore");
	await expect(quickAccess).toContainText(`${heroes.length}+ heroes`);
	await expect(quickAccess.getByRole("link")).toHaveCount(4);
	for (const [title, href] of [
		["Hero Lores", "/lores"],
		["Hero Directory", "/heroes"],
		["Statistics", "/stats"],
		["Meta Report", "/meta"],
	]) {
		await expect(
			quickAccess
				.getByRole("link")
				.filter({ has: page.getByRole("heading", { level: 3, name: title }) }),
		).toHaveAttribute("href", href);
	}

	const search = page.getByPlaceholder("Search heroes by name...");
	await search.click();
	await search.pressSequentially("Edith");
	await expect(page.getByRole("dialog").getByRole("button", { name: /Edith/ })).toBeVisible();
	await screenshot(page, "home", info);
});

test("heroes lists every hero", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes("/v1/heroes?include=meta&limit=500");
	const heroes = fixture<Hero[]>("/v1/heroes", { limit: "500", include: "meta" });

	await open(page, "/heroes");
	await expect(page.getByText(`Showing ${heroes.length} of ${heroes.length} heroes`)).toBeVisible();
	await expect(page.getByRole("heading", { name: "Edith", exact: true })).toBeVisible();
	await screenshot(page, "heroes", info);
});

test("the sitemap lists every hero", async ({ request, expectApiRoutes }) => {
	expectApiRoutes("/v1/heroes?limit=500", "/v1/wikis");
	const heroes = fixture<Hero[]>("/v1/heroes", { limit: "500" });

	const response = await request.get("/sitemap.xml");
	expect(response.status()).toBe(200);
	const xml = await response.text();
	expect(xml.match(/<loc>[^<]*\/heroes\/[^<]+<\/loc>/g)).toHaveLength(heroes.length);
	expect(xml).toContain("<loc>https://loreofdawn.com/heroes/chang&apos;e</loc>");
	expect(xml).toContain("<loc>https://loreofdawn.com/lores/chang&apos;e</loc>");
});

test("robots.txt allows every path and names the sitemap", async ({ request, expectApiRoutes }) => {
	expectApiRoutes();
	const response = await request.get("/robots.txt");
	expect(response.status()).toBe(200);
	expect(response.headers()["content-type"]).toBe("text/plain");
	expect(await response.text()).toBe(
		"User-Agent: *\nAllow: /\n\nSitemap: https://loreofdawn.com/sitemap.xml\n",
	);
});

test("the manifest icons exist at their declared sizes", async ({ request, expectApiRoutes }) => {
	expectApiRoutes();
	const manifest = (await (await request.get("/manifest.webmanifest")).json()) as {
		icons: { src: string; sizes: string }[];
	};
	expect(manifest.icons.length).toBeGreaterThan(0);

	for (const icon of manifest.icons) {
		const response = await request.get(icon.src);
		expect.soft(response.status(), icon.src).toBe(200);
		expect.soft(response.headers()["content-type"], icon.src).toBe("image/png");
		const png = await response.body();
		expect.soft(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
	}
});

test("hero detail shows every section", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes(`/v1/heroes/edith/${DEFAULT_RANK}`, "/v1/wikis/names");
	const hero = fixture<HeroDetail>(`/v1/heroes/edith/${DEFAULT_RANK}`);

	await open(page, "/heroes/edith");
	await expect(page.getByRole("heading", { level: 1, name: exactly("Edith") })).toBeVisible();
	await expect(
		page.getByText("Win Rate", { exact: true }).first().locator("xpath=following-sibling::div[1]"),
	).toHaveText(percent(hero.meta.win_rate));
	await expect(
		card(page, "Skills")
			.getByRole("heading", { name: exactly(hero.profile.skills[0].name) })
			.first(),
	).toBeVisible();
	await expect(
		card(page, "Strong Against").getByRole("img", {
			name: exactly(hero.profile.relation.strong_against[0].heroes[0].name),
		}),
	).toBeVisible();
	await expect(
		card(page, "Best Teammates").getByText(exactly(hero.matchups.most_compatible[0].name)),
	).toBeVisible();

	const graph = page
		.locator("div.select-none")
		.filter({ has: page.getByRole("heading", { name: "Win Rate over time" }) });
	await expect(graph).toContainText(monthDay(hero.graph.trend_start));
	await expect(graph).toContainText(monthDay(hero.graph.trend_end));
	await expect(graph.locator(".recharts-area-curve")).toBeVisible();
	await screenshot(page, "hero-edith", info);
});

test("lores lists stories and searches them", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes("/v1/wikis");
	const wikis = fixture<Wiki[]>("/v1/wikis");
	const longest = [...wikis].sort((a, b) => b.metadata.wordCount - a.metadata.wordCount)[0];
	const loreOfTheDay = wikis[today() % wikis.length];
	const epic = wikis
		.filter((wiki) => wiki.urlName !== loreOfTheDay.urlName)
		.sort((a, b) => b.metadata.epicnessScore - a.metadata.epicnessScore)
		.slice(0, 3);

	await open(page, "/lores");
	await expect(
		sectionWith(page, 2, "Lore of the Day").getByRole("heading", {
			level: 2,
			name: slugName(loreOfTheDay.hero),
		}),
	).toBeVisible();
	for (const wiki of epic) {
		await expect(
			sectionWith(page, 2, "Epic Stories").getByRole("heading", {
				level: 3,
				name: slugName(wiki.hero),
			}),
		).toBeVisible();
	}
	await expect(page.getByText(`Showing 12 of ${wikis.length} lores`)).toBeVisible();
	await expect(
		sectionWith(page, 2, "All Lores").getByRole("heading", {
			level: 3,
			name: slugName(longest.hero),
		}),
	).toBeVisible();
	await screenshot(page, "lores", info);

	const search = page.getByRole("textbox", { name: "Search lore" });
	await search.click();
	await search.pressSequentially("Edith");
	await expect(page.getByRole("heading", { name: "Search Results" })).toBeVisible();
	await expect(page.getByRole("heading", { level: 3, name: exactly("Edith") })).toBeVisible();
});

test("lore detail shows every section", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes(
		"/v1/heroes/assets/edith",
		"/v1/heroes/list",
		"/v1/wikis/names",
		"/v1/wikis/edith",
	);
	const wiki = fixture<WikiDetail>("/v1/wikis/edith");
	const profileStart = wiki.sections.profile.markdown.split(",")[0];

	await open(page, "/lores/edith");
	await expect(page.getByRole("heading", { level: 1, name: exactly("Edith") })).toBeVisible();
	await expect(sectionWith(page, 2, "Profile")).toContainText(profileStart);
	await expect(sectionWith(page, 2, "Backstory")).toContainText(wiki.metadata.openingLine);
	await expect(
		sectionWith(page, 2, "Relationships & Connections")
			.getByRole("link", { name: slugName(wiki.metadata.relationships.allies[0]) })
			.first(),
	).toBeVisible();

	const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
	expect(scripts.map((script) => (JSON.parse(script) as { "@type": string })["@type"])).toContain(
		"Article",
	);
	for (const script of scripts) expect(script).not.toMatch(/[<>&]/);
	await screenshot(page, "lore-edith", info);
});

test("lore detail keeps the double quotes in the text", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(
		"/v1/heroes/assets/edith",
		"/v1/heroes/list",
		"/v1/wikis/names",
		"/v1/wikis/edith",
	);
	const { story, side_story, trivia } = fixture<WikiDetail>("/v1/wikis/edith").sections;

	await open(page, "/lores/edith");
	await page.waitForLoadState("networkidle");
	await expect
		.soft(sectionWith(page, 2, "Backstory"))
		.toContainText(firstQuotation([story.markdown]));
	const quoted = sectionWith(page, 2, "Backstory").locator("blockquote p").first();
	const generated = await quoted.evaluate((paragraph) =>
		["::before", "::after"].map((pseudo) => getComputedStyle(paragraph, pseudo).content),
	);
	expect
		.soft(generated, "marks added around a quotation that has its own")
		.toEqual(["none", "none"]);
	const quoting = side_story.chapters.find((chapter) => chapter.content.markdown.includes('"'));
	if (!quoting) throw new Error("the fixture has no chapter with double quotes");
	await page.getByRole("button", { name: /^Chapters/ }).click();
	await expect
		.soft(sectionWith(page, 2, quoting.title))
		.toContainText(firstQuotation([quoting.content.markdown]));
	await page.getByRole("button", { name: "Trivia" }).click();
	await expect
		.soft(sectionWith(page, 2, "Did You Know?"))
		.toContainText(firstQuotation(trivia.map((fact) => fact.markdown)));
});

test("meta shows ranked picks, role rates, and the performance matrix", async ({
	page,
	expectApiRoutes,
}, info) => {
	expectApiRoutes(
		`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-win_rate,pick_rate`,
		`/v1/heroes?include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-ban_rate,-win_rate,-pick_rate`,
		`/v1/heroes/quadrant_data?rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/stats_by_role?rank=${BOARD_DEFAULT_RANK}`,
	);
	const picks = fixture<Hero[]>("/v1/heroes", {
		limit: "3",
		sort: "-ban_rate,-win_rate,-pick_rate",
		include: "meta",
		rank: BOARD_DEFAULT_RANK,
	});
	const gems = fixture<Hero[]>("/v1/heroes", {
		limit: "3",
		sort: "-win_rate,pick_rate",
		"filter.min_ban_rate": "0.01",
		"filter.max_ban_rate": "0.08",
		"filter.max_pick_rate": "0.05",
		"filter.min_win_rate": "0.52",
		include: "meta",
		rank: BOARD_DEFAULT_RANK,
	});
	const roles = fixture<RoleStats>("/v1/heroes/stats_by_role", { rank: BOARD_DEFAULT_RANK }).data;
	const points = fixture<QuadrantPoint[]>("/v1/heroes/quadrant_data", {
		rank: BOARD_DEFAULT_RANK,
	}).filter((point) => point.winRate !== null && point.pickRate !== null);

	await open(page, "/meta");
	await expect(page.getByRole("heading", { level: 1, name: "Meta Report" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Tier list", exact: true })).toHaveAttribute(
		"href",
		new RegExp(`/tier-list\\?rank=${BOARD_DEFAULT_RANK}`),
	);
	for (const [title, heroes] of [
		["Meta Picks", picks],
		["Hidden Gems", gems],
	] as const) {
		const section = sectionWith(page, 2, title);
		await expect(section).toBeVisible();
		if (heroes[0])
			await expect(section.getByRole("link").first()).toContainText(heroes[0].profile.name);
	}

	await expect(page.getByRole("heading", { name: "Role Comparison" })).toBeVisible();
	for (const role of roles) {
		await expect(page.getByRole("rowheader", { name: exactly(role.role) })).toBeVisible();
		await expect(
			page
				.getByRole("row")
				.filter({ has: page.getByRole("rowheader", { name: exactly(role.role) }) }),
		).toContainText(percent(role.averageWinRate));
	}
	await expect(page.getByRole("heading", { name: "Performance Matrix" })).toBeVisible();
	await expect(page.locator(".recharts-scatter-symbol")).toHaveCount(points.length);
	await screenshot(page, "meta", info);
});

test("stats shows the ranked table with 50 rows per page", async ({
	page,
	expectApiRoutes,
}, info) => {
	expectApiRoutes(`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`);
	const rows = fixture<Hero[]>("/v1/heroes/table", { rank: BOARD_DEFAULT_RANK });

	await open(page, "/stats");
	await expect(page.getByRole("heading", { level: 1, name: "Hero Statistics" })).toBeVisible();
	await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(Math.min(50, rows.length));
	await expect(page.getByRole("table").locator("tbody tr").first()).toContainText(topBanned(rows), {
		ignoreCase: true,
	});
	await expect(page.getByRole("button", { name: "Table options" })).toBeVisible();
	if (info.project.name === "mobile") {
		const rate = page
			.getByRole("table")
			.getByRole("row")
			.filter({ hasText: "Kalea" })
			.getByText("1.2%", { exact: true });
		const [rateBox, chatBox] = await Promise.all([
			rate.boundingBox(),
			page.getByRole("button", { name: /ASK DAWN/i }).boundingBox(),
		]);
		if (!rateBox || !chatBox) throw new Error("the mobile table rate or chat control has no box");
		expect(rateBox.x + rateBox.width).toBeLessThan(chatBox.x);
	}
	await screenshot(page, "stats", info);
});

test("stats restores saved presets and column choices", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`);
	await open(page, "/stats");
	await page.waitForLoadState("networkidle");

	await page.getByRole("button", { name: "Table options" }).click();
	await page.getByText("Columns", { exact: true }).hover();
	await page.getByRole("menuitemcheckbox", { name: "Difficulty" }).click();
	await expect(
		page.getByRole("table").getByRole("columnheader", { name: "Difficulty" }),
	).toBeVisible();
	await expect
		.poll(() => page.evaluate(() => localStorage.getItem("stats-column-visibility")))
		.toContain("difficulty");
	await page.reload();
	await expect(
		page.getByRole("table").getByRole("columnheader", { name: "Difficulty" }),
	).toBeVisible();

	await page.getByPlaceholder("Search heroes...").fill("Edith");
	await page.getByRole("button", { name: "Table options" }).click();
	await page.getByText("Saved presets", { exact: true }).hover();
	await page.getByRole("button", { name: "Save Current Filters" }).click();
	await page.getByLabel("Preset Name").fill("Edith search");
	await page.getByRole("button", { name: "Save Preset" }).click();
	await expect(page.getByPlaceholder("Search heroes...")).toHaveValue("Edith");
	await page.reload();
	await page.getByRole("button", { name: "Table options" }).click();
	await page.getByText("Saved presets", { exact: true }).hover();
	await page.getByRole("button", { name: /Edith search/ }).click();
	await expect(page.getByPlaceholder("Search heroes...")).toHaveValue("Edith");
});

test("stats restores the rank picked on an earlier visit", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(
		`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/table?rank=${DEFAULT_RANK}`,
	);
	const leader = topBanned(fixture<Hero[]>("/v1/heroes/table", { rank: DEFAULT_RANK }));
	const selector = page.getByRole("combobox").filter({ hasText: RANK_NAME });
	const firstRow = page.getByRole("table").locator("tbody tr").first();

	await open(page, "/stats");
	await page.waitForLoadState("networkidle");
	await selector.click();
	await page.getByRole("option", { name: DEFAULT_LABEL }).click();
	await expect(page).toHaveURL(new RegExp(`/stats\\?rank=${DEFAULT_RANK}$`));
	await expect(firstRow).toContainText(leader, { ignoreCase: true });

	await open(page, "/stats");
	await expect(selector).toHaveText(DEFAULT_LABEL);
	await expect(page).toHaveURL(new RegExp(`/stats\\?rank=${DEFAULT_RANK}$`));
	await expect(firstRow).toContainText(leader, { ignoreCase: true });
});

const rankSelector = (page: Page) => page.getByRole("combobox").filter({ hasText: RANK_NAME });

const pickRank = async (page: Page, name: string) => {
	await rankSelector(page).click();
	await page.getByRole("option", { name }).click();
	await expect(page).toHaveURL(new RegExp(`rank=${name.toLowerCase()}$`));
	await expect(rankSelector(page)).toHaveText(name);
};

// Waiting for the new history entry stops a URL assertion from passing on the page before the click.
const clickHeaderLink = async (page: Page, name: string) => {
	const entries = await page.evaluate(() => history.length);
	const toggle = page.getByRole("button", { name: "Toggle navigation" });
	if (await toggle.isVisible()) await toggle.click();
	await page.getByRole("navigation").getByRole("link", { name, exact: true }).click();
	await expect.poll(() => page.evaluate(() => history.length)).toBe(entries + 1);
};

const savedRank = (page: Page) =>
	page.evaluate(() => localStorage.getItem("stats-rank-preference"));

test("stats restores the saved rank when a header link arrives without one", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(
		`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/table?rank=${DEFAULT_RANK}`,
		"/v1/wikis",
	);
	const leader = topBanned(fixture<Hero[]>("/v1/heroes/table", { rank: DEFAULT_RANK }));
	const firstRow = page.getByRole("table").locator("tbody tr").first();
	const lores = page.getByRole("heading", { level: 1, name: /Explore epic/ });

	await open(page, "/stats");
	await page.waitForLoadState("networkidle");
	await pickRank(page, DEFAULT_LABEL);

	await clickHeaderLink(page, "Stats");
	await expect(page).toHaveURL(new RegExp(`/stats\\?rank=${DEFAULT_RANK}$`));
	await expect(rankSelector(page)).toHaveText(DEFAULT_LABEL);
	await expect(firstRow).toContainText(leader, { ignoreCase: true });

	await clickHeaderLink(page, "Lores");
	await expect(lores).toBeVisible();
	await page.waitForLoadState("networkidle");
	await expect(page).toHaveURL(/\/lores$/);

	await clickHeaderLink(page, "Stats");
	await expect(page).toHaveURL(new RegExp(`/stats\\?rank=${DEFAULT_RANK}$`));
	await expect(rankSelector(page)).toHaveText(DEFAULT_LABEL);
	await page.goBack();
	await expect(page).toHaveURL(/\/lores$/);
	await expect(lores).toBeVisible();
});

test("stats keeps the rank in the URL over the saved one", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(
		`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/table?rank=${DEFAULT_RANK}`,
	);
	const leader = topBanned(fixture<Hero[]>("/v1/heroes/table", { rank: BOARD_DEFAULT_RANK }));

	await open(page, "/stats");
	await page.waitForLoadState("networkidle");
	await pickRank(page, DEFAULT_LABEL);

	await open(page, `/stats?rank=${BOARD_DEFAULT_RANK}`);
	await page.waitForLoadState("networkidle");
	await expect(rankSelector(page)).toHaveText(BOARD_LABEL);
	await expect(page).toHaveURL(new RegExp(`/stats\\?rank=${BOARD_DEFAULT_RANK}$`));
	await expect(page.getByRole("table").locator("tbody tr").first()).toContainText(leader, {
		ignoreCase: true,
	});
	expect(await savedRank(page)).toBe(DEFAULT_RANK);
});

test("stats lets the back button return to the default rank", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(
		`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/table?rank=${DEFAULT_RANK}`,
	);

	await open(page, "/stats");
	await page.waitForLoadState("networkidle");
	await pickRank(page, DEFAULT_LABEL);

	await page.goBack();
	await expect(rankSelector(page)).toHaveText(BOARD_LABEL);
	await page.waitForLoadState("networkidle");
	await expect(page).toHaveURL(/\/stats$/);
});

test("meta shows the rank picked on stats", async ({ page, expectApiRoutes }) => {
	const bothRanks = [BOARD_DEFAULT_RANK, DEFAULT_RANK].flatMap((rank) => [
		`/v1/heroes/table?rank=${rank}`,
		`/v1/heroes/quadrant_data?rank=${rank}`,
		`/v1/heroes/stats_by_role?rank=${rank}`,
		`/v1/heroes?include=meta&limit=3&rank=${rank}&sort=-ban_rate,-win_rate,-pick_rate`,
		`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${rank}&sort=-win_rate,pick_rate`,
	]);
	expectApiRoutes(...bothRanks);

	await open(page, "/stats");
	await page.waitForLoadState("networkidle");
	await pickRank(page, DEFAULT_LABEL);

	await clickHeaderLink(page, "Meta");
	await expect(page).toHaveURL(new RegExp(`/meta\\?rank=${DEFAULT_RANK}$`));
	await expect(rankSelector(page)).toHaveText(DEFAULT_LABEL);
	await expect(page.getByText(new RegExp(`^Rank: ${DEFAULT_RANK}$`, "i"))).toBeVisible();
});
