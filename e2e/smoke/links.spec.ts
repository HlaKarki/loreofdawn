import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { FIXTURE_PORT } from "../lib/ports";
import { exactly, fixture, today, RATES } from "./fixtures";
import { expect, test } from "./test";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK } from "../../packages/utils/src/ranks";

type Hero = {
	profile: { name: string; url_name: string; updatedAt: number };
	meta: { updatedAt: number };
};
type HeroDetail = {
	profile: { relation: Record<string, { heroes: { name: string }[] }[]> };
	matchups: Record<string, { name: string }[] | unknown>;
};
type Wiki = {
	urlName: string;
	lastUpdated: number | null;
	metadata: { updatedAt: number };
};

const MATCHUP_LISTS = ["most_compatible", "worst_counter", "least_compatible", "best_counter"];

const hrefs = async (links: Locator): Promise<string[]> =>
	(await links.evaluateAll((all) => all.map((link) => link.getAttribute("href") ?? ""))).map(
		decodeURIComponent,
	);

const answerWith = (request: APIRequestContext, route: string, answer: string) =>
	request.get(`http://127.0.0.1:${FIXTURE_PORT}/__answer`, { params: { route, with: answer } });

const HOME_ROUTES = [
	"/v1/heroes?include=meta&limit=500",
	`/v1/heroes?include=meta&limit=500&rank=${BOARD_DEFAULT_RANK}`,
	`/v1/heroes/meta?name=all&rank=${BOARD_DEFAULT_RANK}`,
	"/v1/wikis/names",
];

const LORE_ROUTES = [
	"/v1/heroes/assets/edith",
	"/v1/heroes/list",
	"/v1/wikis/edith",
	"/v1/wikis/names",
];

const heroLinks = (page: Page) => page.locator('a[href^="/heroes/"]');
const loreLinks = (page: Page) => page.locator('a[href^="/lores/"]');

const head = async (request: APIRequestContext, path: string) => {
	const response = await request.get(path);
	const html = await response.text();
	const all = (pattern: RegExp) =>
		[...html.matchAll(pattern)].map((match) =>
			match[1].replaceAll("&#x27;", "'").replaceAll("&amp;", "&"),
		);
	return {
		status: response.status(),
		title: all(/<title>([^<]*)<\/title>/g),
		canonical: all(/<link rel="canonical" href="([^"]*)"/g),
		robots: all(/<meta name="(?:robots|googlebot)" content="([^"]*)"/g),
	};
};

test.describe("in the server HTML", () => {
	test.use({ javaScriptEnabled: false });

	test("heroes links every hero", async ({ page, expectApiRoutes }) => {
		expectApiRoutes("/v1/heroes?include=meta&limit=500");
		const heroes = fixture<Hero[]>("/v1/heroes", { limit: "500", include: "meta" });

		await page.goto("/heroes");
		await expect(page.getByRole("heading", { level: 1, name: "Heroes" })).toBeVisible();
		expect((await hrefs(heroLinks(page))).sort()).toEqual(
			heroes.map((hero) => `/heroes/${hero.profile.url_name}?rank=${DEFAULT_RANK}`).sort(),
		);
	});

	test("heroes filters by the search in the URL", async ({ page, expectApiRoutes }) => {
		expectApiRoutes("/v1/heroes?include=meta&limit=500");

		await page.goto("/heroes?search=edith");
		await expect(page.getByPlaceholder("Search heroes...")).toHaveValue("edith");
		expect(await hrefs(heroLinks(page))).toEqual([`/heroes/edith?rank=${DEFAULT_RANK}`]);
	});

	test("lores links every lore and shows the first page of them", async ({
		page,
		expectApiRoutes,
	}) => {
		expectApiRoutes("/v1/wikis");
		const wikis = fixture<Wiki[]>("/v1/wikis");

		await page.goto("/lores");
		const all = page
			.locator("section")
			.filter({ has: page.getByRole("heading", { level: 2, name: "All Lores" }) });
		expect((await hrefs(all.locator('a[href^="/lores/"]'))).sort()).toEqual(
			wikis.map((wiki) => `/lores/${wiki.urlName}`).sort(),
		);
		await expect(all.locator('a[href^="/lores/"]:visible')).toHaveCount(12);
	});

	test("a hero page links every hero it names at the same rank", async ({
		page,
		expectApiRoutes,
	}) => {
		expectApiRoutes(
			`/v1/heroes/edith/${BOARD_DEFAULT_RANK}`,
			RATES(BOARD_DEFAULT_RANK),
			"/v1/wikis/names",
		);
		const { profile, matchups } = fixture<HeroDetail>(`/v1/heroes/edith/${BOARD_DEFAULT_RANK}`);
		const related = Object.values(profile.relation).flatMap((groups) =>
			groups.flatMap((group) => group.heroes),
		);
		const matched = MATCHUP_LISTS.flatMap((list) =>
			(matchups[list] as { name: string }[]).slice(0, 5),
		);
		const expected = [...related, ...matched].map(
			(hero) =>
				`/heroes/${hero.name.toLowerCase().replaceAll(" ", "_")}?rank=${BOARD_DEFAULT_RANK}`,
		);

		await page.goto(`/heroes/edith?rank=${BOARD_DEFAULT_RANK}`);
		expect((await hrefs(heroLinks(page))).sort()).toEqual(expected.sort());
	});

	test("a lore page links only the pages that exist", async ({ page, expectApiRoutes }) => {
		expectApiRoutes(
			"/v1/heroes/assets/edith",
			"/v1/heroes/list",
			"/v1/wikis/names",
			"/v1/wikis/edith",
		);
		const lores = fixture<Wiki[]>("/v1/wikis").map((wiki) => `/lores/${wiki.urlName}`);

		await page.goto("/lores/edith");
		const linked = await hrefs(loreLinks(page));
		expect(linked).toContain("/lores/kaja");
		expect(linked.filter((href) => !lores.includes(href))).toEqual([]);
		await expect(page.getByText(exactly("Evil God"))).toBeVisible();
		await expect(page.getByRole("link", { name: "Evil God" })).toHaveCount(0);
	});
});

test("every spelling of a lore names one canonical url", async ({ request, expectApiRoutes }) => {
	expectApiRoutes(
		"/v1/heroes/assets/chang'e",
		"/v1/heroes/assets/chang_e",
		"/v1/heroes/list",
		"/v1/wikis/names",
		"/v1/wikis/chang'e",
		"/v1/wikis/chang_e",
	);
	for (const path of ["/lores/chang_e", "/lores/chang'e"]) {
		const page = await head(request, path);
		expect(page.canonical, path).toEqual(["https://loreofdawn.com/lores/chang'e"]);
		expect(page.title, path).toEqual(["Chang'e - Lore & Backstory | Lore of Dawn"]);
	}
});

test("hero titles name the site", async ({ request, expectApiRoutes }) => {
	expectApiRoutes(`/v1/heroes/edith/${DEFAULT_RANK}`, RATES(DEFAULT_RANK), "/v1/wikis/names");
	const page = await head(request, "/heroes/edith");
	expect(page.title).toEqual(["Edith - Stats, Abilities & Matchups | Lore of Dawn"]);
	expect(page.robots.join()).not.toContain("noindex");
});

test("unknown hero and lore pages ask not to be indexed", async ({ request, expectApiRoutes }) => {
	expectApiRoutes(
		"/v1/heroes/assets/nobody",
		"/v1/heroes/list",
		`/v1/heroes/nobody/${DEFAULT_RANK}`,
		RATES(DEFAULT_RANK),
		"/v1/wikis/names",
		"/v1/wikis/nobody",
	);
	for (const [path, title] of [
		["/heroes/nobody", "Hero not found | Lore of Dawn"],
		["/lores/nobody", "Lore not found | Lore of Dawn"],
	]) {
		const page = await head(request, path);
		expect(page.status, path).toBe(404);
		expect(page.title, path).toEqual([title]);
		expect(page.robots, path).toEqual(["noindex", "noindex"]);
	}
});

test("the sitemap dates each page from its data", async ({ request, expectApiRoutes }) => {
	expectApiRoutes("/v1/heroes?limit=500", "/v1/wikis");
	const heroes = fixture<Hero[]>("/v1/heroes", { limit: "500" });
	const wikis = fixture<Wiki[]>("/v1/wikis");
	const iso = (...times: number[]) => new Date(Math.max(...times)).toISOString();
	const stats = iso(...heroes.flatMap((h) => [h.profile.updatedAt, h.meta.updatedAt]));
	const edith = heroes.find((hero) => hero.profile.url_name === "edith")!;
	const lore = wikis.find((wiki) => wiki.urlName === "edith")!;

	const xml = await (await request.get("/sitemap.xml")).text();
	const lastmod = (url: string) =>
		xml.match(new RegExp(`<loc>${url}</loc>\\n<lastmod>([^<]*)</lastmod>`))?.[1];

	expect(lastmod("https://loreofdawn.com/meta")).toBe(stats);
	expect(lastmod("https://loreofdawn.com/heroes/edith")).toBe(
		iso(edith.profile.updatedAt, edith.meta.updatedAt),
	);
	expect(lastmod("https://loreofdawn.com/lores/edith")).toBe(
		iso(lore.lastUpdated ?? 0, lore.metadata.updatedAt),
	);
});

test("heroes keeps the search box and the URL in step", async ({ page, expectApiRoutes }) => {
	expectApiRoutes("/v1/heroes?include=meta&limit=500");
	const box = page.getByPlaceholder("Search heroes...");

	await page.goto("/heroes");
	await page.waitForLoadState("networkidle");
	await box.click();
	await box.pressSequentially("edth");
	await box.press("ArrowLeft");
	await box.press("ArrowLeft");
	await box.pressSequentially("i");
	await expect(box).toHaveValue("edith");
	await expect(page).toHaveURL(/\/heroes\?search=edith$/);
	await expect(page.getByRole("heading", { level: 3 })).toHaveText(["Edith"]);
	await box.fill("");
	await expect(page).toHaveURL(/\/heroes$/);
});

test("meta links its hero cards at the shown rank", async ({ page, expectApiRoutes }) => {
	const picksQuery = {
		limit: "3",
		sort: "-ban_rate,-win_rate,-pick_rate",
		include: "meta",
		rank: BOARD_DEFAULT_RANK,
	};
	const gemsQuery = {
		limit: "3",
		sort: "-win_rate,pick_rate",
		"filter.min_ban_rate": "0.01",
		"filter.max_ban_rate": "0.08",
		"filter.max_pick_rate": "0.05",
		"filter.min_win_rate": "0.52",
		include: "meta",
		rank: BOARD_DEFAULT_RANK,
	};
	expectApiRoutes(
		`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-win_rate,pick_rate`,
		`/v1/heroes?include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-ban_rate,-win_rate,-pick_rate`,
		`/v1/heroes/quadrant_data?rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/stats_by_role?rank=${BOARD_DEFAULT_RANK}`,
	);
	const picks = fixture<Hero[]>("/v1/heroes", picksQuery);
	const gems = fixture<Hero[]>("/v1/heroes", gemsQuery);
	const expected = [...picks, ...gems].map(
		(hero) => `/heroes/${hero.profile.url_name}?rank=${BOARD_DEFAULT_RANK}`,
	);

	await page.goto("/meta");
	await expect(page.getByRole("heading", { name: "Meta Picks" })).toBeVisible();
	expect((await hrefs(page.locator('main a[href^="/heroes/"]'))).sort()).toEqual(expected.sort());
});

test("stats links heroes at the shown rank", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`);
	const heroes = fixture<Hero[]>("/v1/heroes/table", { rank: BOARD_DEFAULT_RANK });

	await page.goto("/stats");
	await expect(
		page.getByRole("table").locator(`a[href$="?rank=${BOARD_DEFAULT_RANK}"]`),
	).toHaveCount(Math.min(50, heroes.length));
});

test("stats and meta keep their canonical urls and titles", async ({
	request,
	expectApiRoutes,
}) => {
	expectApiRoutes(
		`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-win_rate,pick_rate`,
		`/v1/heroes?include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-ban_rate,-win_rate,-pick_rate`,
		`/v1/heroes/quadrant_data?rank=${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/stats_by_role?rank=${BOARD_DEFAULT_RANK}`,
	);
	const stats = await head(request, "/stats");
	const meta = await head(request, "/meta");
	expect(stats.title).toEqual([
		"Statistics - Hero Win Rates, Pick Rates & Ban Rates | Lore of Dawn",
	]);
	expect(stats.canonical).toEqual(["https://loreofdawn.com/stats"]);
	expect(meta.title).toEqual(["Meta Report | Lore of Dawn"]);
	expect(meta.canonical).toEqual(["https://loreofdawn.com/meta"]);
});

test("hero tiles show their names without a pointer", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(`/v1/heroes/edith/${DEFAULT_RANK}`, RATES(DEFAULT_RANK), "/v1/wikis/names");
	const { profile } = fixture<HeroDetail>(`/v1/heroes/edith/${DEFAULT_RANK}`);
	const name = profile.relation.strong_against[0].heroes[0].name;

	await page.goto("/heroes/edith");
	await page.waitForLoadState("networkidle");
	const label = page
		.getByRole("region", { name: "Strong Against" })
		.getByRole("link", { name: exactly(name) })
		.getByText(exactly(name));
	await expect(label).toBeVisible();
	await expect(label).toHaveCSS("opacity", "1");
});

test("a stat label opens its popover without leaving the page", async ({
	page,
	expectApiRoutes,
}, info) => {
	const onPhone = info.project.name === "mobile";
	expectApiRoutes(
		...(onPhone
			? [`/v1/heroes/edith/${DEFAULT_RANK}`, RATES(DEFAULT_RANK), "/v1/wikis/names"]
			: []),
	);
	test.skip(!onPhone, "the popover exists only on a phone");

	await page.goto("/heroes/edith");
	await page.waitForLoadState("networkidle");
	await page.getByText("WR", { exact: true }).first().tap();
	await expect(page.getByRole("dialog")).toHaveText("Win Rate");
	await expect(page).toHaveURL(/\/heroes\/edith$/);
});

test.describe("in a German browser outside UTC", () => {
	test.use({ timezoneId: "America/New_York", locale: "de-DE" });

	for (const [path, routes] of [
		[
			"/meta",
			[
				`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-win_rate,pick_rate`,
				`/v1/heroes?include=meta&limit=3&rank=${BOARD_DEFAULT_RANK}&sort=-ban_rate,-win_rate,-pick_rate`,
				`/v1/heroes/quadrant_data?rank=${BOARD_DEFAULT_RANK}`,
				`/v1/heroes/stats_by_role?rank=${BOARD_DEFAULT_RANK}`,
			],
		],
		["/stats", [`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`]],
	] as const) {
		test(`${path} serves a UTC time and the browser shows local time`, async ({
			page,
			request,
			expectApiRoutes,
		}) => {
			await request.get(`http://127.0.0.1:${FIXTURE_PORT}/__reset`);
			expectApiRoutes(...routes);
			const served = await (await request.get(path)).text();
			expect(served).toMatch(/<time [^>]*>[^<]*UTC<\/time>/);

			await page.goto(path);
			await page.waitForLoadState("networkidle");
			await expect(page.locator("time").first()).not.toContainText("UTC");
		});
	}

	test("a lore page hydrates", async ({ page, expectApiRoutes }) => {
		expectApiRoutes(
			"/v1/heroes/assets/edith",
			"/v1/heroes/list",
			"/v1/wikis/names",
			"/v1/wikis/edith",
		);

		await page.goto("/lores/edith");
		await page.waitForLoadState("networkidle");
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	});
});

test("a hero with no lore gets no lore link", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(
		`/v1/heroes/edith/${DEFAULT_RANK}`,
		`/v1/heroes/sora/${DEFAULT_RANK}`,
		RATES(DEFAULT_RANK),
		"/v1/wikis/names",
	);

	await page.goto("/heroes/sora");
	await expect(page.getByRole("heading", { level: 1, name: exactly("Sora") })).toBeVisible();
	await expect(loreLinks(page)).toHaveCount(0);

	await page.goto("/heroes/edith");
	await expect(loreLinks(page)).toHaveAttribute("href", "/lores/edith");
});

for (const answer of ["404", "drop"]) {
	test(`a hero page keeps its lore link when the lore names ${answer}`, async ({
		page,
		request,
		expectApiRoutes,
	}) => {
		expectApiRoutes(`/v1/heroes/sora/${DEFAULT_RANK}`, RATES(DEFAULT_RANK), "/v1/wikis/names");
		await answerWith(request, "/v1/wikis/names", answer);

		expect((await page.goto("/heroes/sora"))?.status()).toBe(200);
		await expect(loreLinks(page)).toHaveAttribute("href", "/lores/sora");
	});
}

test("home offers the lore only when the hero of the day has one", async ({
	page,
	request,
	expectApiRoutes,
}) => {
	expectApiRoutes(...HOME_ROUTES);
	const heroes = fixture<Hero[]>("/v1/heroes", { limit: "500", include: "meta" });
	const { url_name } = heroes[today() % heroes.length].profile;
	const hasLore = fixture<string[]>("/v1/wikis/names").includes(url_name);
	const readLore = page.getByRole("link", { name: "Read lore", exact: true });

	await page.goto("/");
	await page.waitForLoadState("networkidle");
	await expect(readLore).toHaveCount(hasLore ? 1 : 0);

	await answerWith(request, "/v1/wikis/names", "empty");
	await page.goto("/");
	await page.waitForLoadState("networkidle");
	await expect(page.getByRole("link", { name: "View Hero" })).toBeVisible();
	await expect(readLore).toHaveCount(0);

	await answerWith(request, "/v1/wikis/names", "404");
	await page.goto("/");
	await expect(readLore).toHaveAttribute("href", `/lores/${url_name}`);
});

for (const answer of ["404", "500", "drop", "hang"]) {
	test(`a lore page keeps every related link when its lookups ${answer}`, async ({
		page,
		request,
		expectApiRoutes,
	}) => {
		expectApiRoutes(...LORE_ROUTES);
		await answerWith(request, "/v1/wikis/names", answer);
		await answerWith(request, "/v1/heroes/list", answer);

		expect((await page.goto("/lores/edith"))?.status()).toBe(200);
		const linked = await hrefs(loreLinks(page));
		expect(linked).toEqual(expect.arrayContaining(["/lores/kaja", "/lores/evil_god"]));
	});
}

test("a lore page still drops dead links when only the hero list fails", async ({
	page,
	request,
	expectApiRoutes,
}) => {
	expectApiRoutes(...LORE_ROUTES);
	await answerWith(request, "/v1/heroes/list", "drop");

	await page.goto("/lores/edith");
	const linked = await hrefs(loreLinks(page));
	expect(linked).toContain("/lores/kaja");
	expect(linked).not.toContain("/lores/evil_god");
});

test("an unmatched url asks not to be indexed", async ({ request, expectApiRoutes }) => {
	expectApiRoutes();
	for (const path of ["/no-such-page", "/heroes/edith/nothing", "/lores/edith/nothing"]) {
		const page = await head(request, path);
		expect(page.status, path).toBe(404);
		expect(page.robots, path).toEqual(["noindex", "noindex"]);
	}
});
