import type { Locator, Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { suggest } from "../../apps/web/src/features/counters/suggest";
import { isRarelyPicked, RARE_LABEL } from "../../apps/web/src/features/tier-list/tierize";
import { FIXTURE_PORT } from "../lib/ports";
import { exactly, fixture, DEFAULT_LABEL, RANK_NAME } from "./fixtures";
import { expect, test } from "./test";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK } from "../../packages/utils/src/ranks";

type Matchups = Parameters<typeof suggest>[0];
type Row = {
	profile: { id: number; name: string; url_name: string };
	meta: { pick_rate: number; ban_rate: number };
};

const MATCHUPS = (rank: string) => `/v1/heroes/matchups?rank=${rank}`;
const TABLE = (rank: string) => `/v1/heroes/table?rank=${rank}`;
const BOTH = (rank: string) => [MATCHUPS(rank), TABLE(rank)];

const roster = fixture<Row[]>("/v1/heroes/table", { rank: BOARD_DEFAULT_RANK }).map(
	(row) => row.profile,
);

const idOf = (name: string) => roster.find((hero) => hero.name === name)!.id;

const expected = (enemies: string[], rank = BOARD_DEFAULT_RANK) =>
	suggest(fixture<Matchups>("/v1/heroes/matchups", { rank }), enemies.map(idOf));

const signed = (change: number) => `${change > 0 ? "+" : ""}${(change * 100).toFixed(1)}%`;

const heroes = (page: Page) => page.getByRole("list", { name: "Heroes", exact: true });
const tile = (page: Page, name: string) => heroes(page).getByRole("link", { name: exactly(name) });
const slots = (page: Page) => page.getByRole("list", { name: "Picked enemies" }).getByRole("link");
const removeSlot = (page: Page, name: string) =>
	page.getByRole("link", { name: `Remove ${name}`, exact: true });
const suggestions = (page: Page) =>
	page.getByRole("list", { name: "Suggested heroes" }).locator(":scope > li");
const search = (page: Page) => page.getByRole("searchbox", { name: "Search heroes" });

const picked = (page: Page) =>
	slots(page).evaluateAll((all) => all.map((link) => link.getAttribute("aria-label")));

const removes = (...names: string[]) => names.map((name) => `Remove ${name}`);

const suggestedNames = (page: Page) =>
	suggestions(page)
		.locator("a > span:first-of-type > span:first-child")
		.evaluateAll((all) => all.map((span) => span.textContent));

const press = (target: Locator, isPhone: boolean | undefined) =>
	isPhone ? target.tap() : target.click();

const open = async (page: Page, path: string) => {
	await page.goto(path);
	await page.waitForLoadState("networkidle");
};

test.describe("counters in the server HTML", () => {
	test.use({ javaScriptEnabled: false });

	test("shows only the picker and one line with no picks", async ({ page, expectApiRoutes }) => {
		expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));

		await page.goto("/counters");
		await expect(
			page.getByRole("heading", { level: 1, name: "Mobile Legends Counter Picker" }),
		).toBeVisible();
		await expect(page.getByText("Pick up to 5 enemy heroes")).toBeVisible();
		await expect(heroes(page).getByRole("link")).toHaveCount(roster.length);
		await expect(slots(page)).toHaveCount(0);
		await expect(page.getByRole("list", { name: "Suggested heroes" })).toHaveCount(0);
		await expect(page.getByText("5 counters per hero")).toHaveCount(0);
	});

	test("restores the picks of a shared link and follows a pick link", async ({
		page,
		expectApiRoutes,
	}) => {
		expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
		const enemies = ["Miya", "Tigreal", "Layla"];

		await page.goto("/counters?enemies=miya,tigreal,layla");
		await expect.poll(() => picked(page)).toEqual(removes(...enemies));
		await expect(page.getByText("The data holds only 5 counters per hero.")).toBeVisible();
		await expect
			.poll(() => suggestedNames(page))
			.toEqual(expected(enemies).map(({ name }) => name));

		await removeSlot(page, "Tigreal").click();
		await expect.poll(() => picked(page)).toEqual(removes("Miya", "Layla"));
		await expect(page).toHaveURL(/\/counters\?enemies=miya(,|%2C)layla$/);
	});
});

test("counters shows each suggestion with its total and every enemy", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
	const enemies = ["Miya", "Tigreal", "Layla"];
	const [first] = expected(enemies);
	const hero = roster.find(({ id }) => id === first.id)!;

	await open(page, "/counters?enemies=miya,tigreal,layla");
	const row = suggestions(page).first();
	await expect(row.getByRole("link")).toHaveAttribute(
		"href",
		`/heroes/${hero.url_name}?rank=${BOARD_DEFAULT_RANK}`,
	);
	await expect(row).toContainText(`${signed(first.total)} total`);
	for (const [place, enemy] of enemies.entries()) {
		const change = first.against[place];
		const cell = row.getByRole("listitem").nth(place);
		await expect(cell.getByRole("img", { name: `against ${enemy}` })).toBeVisible();
		await expect(cell).toHaveText(change === null ? "no data" : signed(change));
	}
	await expect(page.getByRole("list", { name: "Suggested heroes" })).toContainText("no data");
});

test("counters shows a recorded loss with a minus and lists only heroes who come out ahead", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
	const enemies = ["Miya", "Tigreal", "Layla", "Fanny", "Estes"];
	const all = expected(enemies);
	const place = all.findIndex(({ against }) => against.some((change) => (change ?? 0) < 0));
	expect(place, "the fixture has a suggestion with a recorded loss").toBeGreaterThanOrEqual(0);
	const enemy = all[place].against.findIndex((change) => (change ?? 0) < 0);

	await open(page, "/counters?enemies=miya,tigreal,layla,fanny,estes");
	await expect(suggestions(page)).toHaveCount(all.length);
	const cell = suggestions(page).nth(place).getByRole("listitem").nth(enemy);
	await expect(cell).toHaveText(signed(all[place].against[enemy]!));
	await expect(cell).toHaveText(/^-/);
	await expect(page.getByText("minus means it loses")).toBeVisible();
	await expect(suggestions(page).filter({ hasText: /-[\d.]+% total/ })).toHaveCount(0);
	await expect(suggestions(page).filter({ hasText: "+0.0% total" })).toHaveCount(0);
});

test("counters keeps every value inside its own cell", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
	const enemies = ["Claude", "Yu Zhong", "Gloo", "Baxia", "Dori"];
	const widest = expected(enemies)
		.flatMap(({ against }) => against)
		.reduce<number>((most, change) => Math.max(most, Math.abs(change ?? 0)), 0);
	expect(widest, "the fixture has a two digit value").toBeGreaterThanOrEqual(0.1);

	for (const query of ["claude,yu_zhong,gloo,baxia,dori", "claude,baxia,dori"]) {
		await open(page, `/counters?enemies=${query}`);
		const cells = suggestions(page).getByRole("listitem");
		expect(
			await cells.evaluateAll((all) => all.filter((c) => c.scrollWidth > c.clientWidth).length),
			query,
		).toBe(0);
	}
});

test("counters marks the rarely picked suggestions", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
	const enemies = ["Miya", "Tigreal", "Layla"];
	const rows = fixture<Row[]>("/v1/heroes/table", { rank: BOARD_DEFAULT_RANK });
	const rare = expected(enemies)
		.filter(({ id }) => {
			const { meta } = rows.find((row) => row.profile.id === id)!;
			return isRarelyPicked(meta.pick_rate, meta.ban_rate);
		})
		.map(({ name }) => name);
	expect(rare.length).toBeGreaterThan(0);
	expect(rare.length).toBeLessThan(expected(enemies).length);

	await open(page, "/counters?enemies=miya,tigreal,layla");
	const marked = suggestions(page).filter({ hasText: RARE_LABEL });
	expect(
		await marked.locator("a > span:first-of-type > span:first-child").allTextContents(),
	).toEqual(rare);
});

test("counters picks by tapping, removes a pick and refetches nothing", async ({
	page,
	request,
	expectApiRoutes,
	hasTouch,
}) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));

	await open(page, "/counters");
	await press(tile(page, "Balmond"), hasTouch);
	await expect(page).toHaveURL(/\?enemies=balmond$/);
	await expect(suggestions(page)).toHaveCount(expected(["Balmond"]).length);
	await expect(tile(page, "Balmond")).toHaveAttribute("aria-current", "true");

	await press(search(page), hasTouch);
	await page.keyboard.type("xbo");
	await expect(heroes(page).getByRole("link")).toHaveCount(1);
	await press(tile(page, "X.Borg"), hasTouch);
	await expect(search(page)).toHaveValue("");
	await expect(heroes(page).getByRole("link")).toHaveCount(roster.length);
	await expect.poll(() => picked(page)).toEqual(removes("Balmond", "X.Borg"));
	await expect
		.poll(() => suggestedNames(page))
		.toEqual(expected(["Balmond", "X.Borg"]).map(({ name }) => name));

	await press(removeSlot(page, "Balmond"), hasTouch);
	await expect(page).toHaveURL(/\?enemies=x\.borg$/);
	await press(tile(page, "X.Borg"), hasTouch);
	await expect(page).toHaveURL(/\/counters$/);
	await expect(slots(page)).toHaveCount(0);

	const served = await request.get(`http://127.0.0.1:${FIXTURE_PORT}/__served`);
	expect(((await served.json()) as string[]).sort()).toEqual(BOTH(BOARD_DEFAULT_RANK));
});

test("counters picks the first match on Enter and says when nothing matches", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));

	await open(page, "/counters");
	await search(page).click();
	await page.keyboard.type("lay");
	await page.keyboard.press("Enter");
	await expect.poll(() => picked(page)).toEqual(removes("Layla"));
	await expect(search(page)).toHaveValue("");

	await page.keyboard.type("zzz");
	await expect(page.getByText('No hero matches "zzz".')).toBeVisible();
	await page.keyboard.press("Enter");
	await expect.poll(() => picked(page)).toEqual(removes("Layla"));
});

test("counters keeps the grid where it was scrolled to after a pick", async ({
	page,
	expectApiRoutes,
	hasTouch,
}) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));

	await open(page, "/counters");
	await heroes(page).evaluate((grid) => grid.scrollTo(0, 300));
	const before = await heroes(page).evaluate((grid) => grid.scrollTop);
	expect(before).toBeGreaterThan(0);
	const name = await heroes(page).evaluate((grid) => {
		const top = grid.getBoundingClientRect().top;
		const tiles = [...grid.querySelectorAll("a")];
		return tiles.find((link) => link.getBoundingClientRect().top >= top)!.textContent!;
	});

	await press(tile(page, name), hasTouch);
	await expect(slots(page)).toHaveCount(1);
	expect(await heroes(page).evaluate((grid) => grid.scrollTop)).toBe(before);
});

test("counters stays where the page was scrolled to after a pick or a removal", async ({
	page,
	expectApiRoutes,
	hasTouch,
}) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
	const scrolled = () => page.evaluate(() => Math.round(scrollY));
	const settled = async (picks: number) => {
		await expect(slots(page)).toHaveCount(picks);
		await page.waitForLoadState("networkidle");
	};

	await open(page, "/counters?enemies=miya,tigreal,layla");
	await page.evaluate(() => scrollTo(0, 120));
	expect(await scrolled()).toBe(120);

	await press(tile(page, "Aamon"), hasTouch);
	await settled(4);
	expect(await scrolled(), "after a pick").toBe(120);

	await press(removeSlot(page, "Aamon"), hasTouch);
	await settled(3);
	expect(await scrolled(), "after a removal").toBe(120);

	await search(page).evaluate((box) => (box as HTMLInputElement).focus({ preventScroll: true }));
	await page.keyboard.type("akai");
	await page.keyboard.press("Enter");
	await settled(4);
	expect(await scrolled(), "after Enter").toBe(120);
});

test("counters tabs through the page in the order it shows", async ({
	page,
	expectApiRoutes,
}, info) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
	const onPhone = info.project.name === "mobile";
	const rank = page.getByRole("combobox");
	const result = suggestions(page).getByRole("link");
	const tiles = heroes(page).getByRole("link");
	// Focusing a hero link preloads its page, and no fixture holds that data.
	await page.route(new RegExp(`/v1/(heroes/\\w+/${BOARD_DEFAULT_RANK}|wikis/names)$`), (route) =>
		route.fulfill({ json: {} }),
	);
	const tabFrom = async (from: Locator, to: Locator) => {
		await from.focus();
		await page.keyboard.press("Tab");
		await expect(to).toBeFocused();
	};

	await open(page, "/counters?enemies=miya");
	if (onPhone) {
		await tabFrom(rank, result.first());
		await tabFrom(result.last(), removeSlot(page, "Miya"));
		await tabFrom(removeSlot(page, "Miya"), tiles.first());
		await tabFrom(tiles.last(), search(page));
	} else {
		await tabFrom(rank, removeSlot(page, "Miya"));
		await tabFrom(removeSlot(page, "Miya"), search(page));
		await tabFrom(search(page), tiles.first());
		await tabFrom(tiles.last(), result.first());
	}
});

test("counters drops unknown and repeated names and stops at 5", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));

	await open(page, "/counters?enemies=nobody,MIYA,miya,chang_e,x.borg,layla,tigreal,balmond");
	await expect
		.poll(() => picked(page))
		.toEqual(removes("Miya", "Chang'e", "X.Borg", "Layla", "Tigreal"));
	await expect(tile(page, "Balmond")).toHaveAttribute("aria-disabled", "true");
	await expect(tile(page, "Balmond")).not.toHaveAttribute("href", /./);
	await expect(tile(page, "Miya")).toHaveAttribute("href", /enemies=/);
});

test("counters changes rank and keeps the picks", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK), ...BOTH(DEFAULT_RANK));
	const rankSelector = page.getByRole("combobox").filter({ hasText: RANK_NAME });

	await open(page, "/counters?enemies=miya,tigreal");
	await rankSelector.click();
	await page.getByRole("option", { name: DEFAULT_LABEL }).click();
	await expect(page).toHaveURL(new RegExp(`rank=${DEFAULT_RANK}`));
	await expect(page).toHaveURL(/enemies=miya(,|%2C)tigreal/);
	await expect(suggestions(page).first().getByRole("link")).toHaveAttribute(
		"href",
		new RegExp(`rank=${DEFAULT_RANK}$`),
	);
	await expect
		.poll(() => suggestedNames(page))
		.toEqual(expected(["Miya", "Tigreal"], DEFAULT_RANK).map(({ name }) => name));
	await expect.poll(() => picked(page)).toEqual(removes("Miya", "Tigreal"));
});

test("counters uses the saved rank", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK), ...BOTH(DEFAULT_RANK));
	await page.addInitScript(
		(rank) => localStorage.setItem("stats-rank-preference", rank),
		DEFAULT_RANK,
	);

	await open(page, "/counters?enemies=miya");
	await expect(page).toHaveURL(new RegExp(`rank=${DEFAULT_RANK}`));
	await expect.poll(() => picked(page)).toEqual(removes("Miya"));
});

test("counters keeps the chat button off the picker and the last result", async ({
	page,
	expectApiRoutes,
}, info) => {
	const onPhone = info.project.name === "mobile";
	expectApiRoutes(...(onPhone ? BOTH(BOARD_DEFAULT_RANK) : []));
	test.skip(!onPhone, "the picker docks only on a phone");

	await open(page, "/counters?enemies=miya,tigreal,layla,balmond,x.borg");
	const button = page.getByRole("button", { name: /ASK\s*DAWN/ });
	const clear = async (target: Locator) => {
		const [a, b] = [await button.boundingBox(), await target.boundingBox()];
		expect(
			a!.x >= b!.x + b!.width ||
				b!.x >= a!.x + a!.width ||
				a!.y >= b!.y + b!.height ||
				b!.y >= a!.y + a!.height,
		).toBe(true);
	};

	await clear(search(page));
	await clear(heroes(page));
	await clear(page.getByRole("list", { name: "Picked enemies" }));

	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	await clear(suggestions(page).last());
	const [last, dock] = [
		await suggestions(page).last().boundingBox(),
		await page.getByRole("region", { name: "Enemy picks" }).boundingBox(),
	];
	expect(last!.y + last!.height).toBeLessThanOrEqual(dock!.y);
	await expect(page.locator("footer p").first()).toBeInViewport();
});

test("counters names itself and keeps one canonical url", async ({ request, expectApiRoutes }) => {
	expectApiRoutes(
		...BOTH(BOARD_DEFAULT_RANK),
		...BOTH(DEFAULT_RANK),
		"/v1/heroes?limit=500",
		"/v1/wikis",
	);

	for (const path of [
		"/counters",
		`/counters?enemies=miya,tigreal&rank=${DEFAULT_RANK}`,
		"/counters?enemies=1&rank=2&utm_source=x",
	]) {
		const response = await request.get(path, { maxRedirects: 0 });
		expect(response.status(), path).toBe(200);
		const html = await response.text();
		expect(html, path).toContain("<title>Mobile Legends Counter Picker | Lore of Dawn</title>");
		expect(html, path).toContain('<link rel="canonical" href="https://loreofdawn.com/counters"/>');
		expect(html, path).toMatch(/<meta name="description" content="Pick up to 5 enemy heroes/);
	}
	const sitemap = await (await request.get("/sitemap.xml")).text();
	expect(sitemap).toContain("<loc>https://loreofdawn.com/counters</loc>");
});

test("counters opens from the header", async ({ page, expectApiRoutes }) => {
	expectApiRoutes("/v1/wikis", ...BOTH(BOARD_DEFAULT_RANK));

	await open(page, "/lores");
	const toggle = page.getByRole("button", { name: "Toggle navigation" });
	if (await toggle.isVisible()) await toggle.click();
	await page
		.getByRole("navigation")
		.getByRole("link", { name: exactly("Counters") })
		.click();
	await expect(page).toHaveURL(/\/counters$/);
	await expect(heroes(page).getByRole("link")).toHaveCount(roster.length);
});

test("a hero page opens the counter picker against that hero", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(
		`/v1/heroes/edith/${BOARD_DEFAULT_RANK}`,
		`/v1/heroes/meta?name=all&rank=${BOARD_DEFAULT_RANK}`,
		"/v1/wikis/names",
		...BOTH(BOARD_DEFAULT_RANK),
	);

	await open(page, `/heroes/edith?rank=${BOARD_DEFAULT_RANK}`);
	await page.getByRole("main").getByRole("link", { name: "Counters", exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`/counters\\?enemies=edith&rank=${BOARD_DEFAULT_RANK}$`));
	await expect.poll(() => picked(page)).toEqual(removes("Edith"));
	await expect
		.poll(() => suggestedNames(page))
		.toEqual(expected(["Edith"]).map(({ name }) => name));
});

for (const route of BOTH(BOARD_DEFAULT_RANK)) {
	test(`counters shows the error page when ${route} fails`, async ({
		request,
		expectApiRoutes,
	}) => {
		expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
		await request.get(`http://127.0.0.1:${FIXTURE_PORT}/__answer`, {
			params: { route, with: "500" },
		});

		const response = await request.get("/counters");
		const html = await response.text();
		expect(response.status()).toBe(500);
		expect(html).toContain("Something went wrong!");
		expect(html).not.toContain('aria-label="Heroes"');
	});
}

test("counters screenshots", async ({ page, expectApiRoutes }, info) => {
	expectApiRoutes(...BOTH(BOARD_DEFAULT_RANK));
	const shot = (name: string) =>
		page.screenshot({
			path: fileURLToPath(
				new URL(`../screenshots/counters-${name}-${info.project.name}.png`, import.meta.url),
			),
			animations: "disabled",
		});

	await open(page, "/counters");
	await shot("empty");
	await open(page, "/counters?enemies=miya,tigreal,layla");
	await shot("picked");
});
