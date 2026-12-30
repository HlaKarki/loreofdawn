import type { APIRequestContext, Page } from "@playwright/test";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK, rankLabel, RANKS } from "../../packages/utils/src/ranks";
import { FIXTURE_PORT } from "../lib/ports";
import { EMPTY_RANK } from "../routes";
import { RATES } from "./fixtures";
import { expect, test } from "./test";

const LABELS = RANKS.map((rank) => rank.label);
const EMPTY_LABEL = rankLabel(EMPTY_RANK);
const SENTENCE = `The stats for ${EMPTY_LABEL} rank are not in yet.`;

const TABLE = (rank: string) => `/v1/heroes/table?rank=${rank}`;
const MATCHUPS = (rank: string) => `/v1/heroes/matchups?rank=${rank}`;
const metaRoutes = (rank: string) => [
	`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${rank}&sort=-win_rate,pick_rate`,
	`/v1/heroes?include=meta&limit=3&rank=${rank}&sort=-ban_rate,-win_rate,-pick_rate`,
	`/v1/heroes/quadrant_data?rank=${rank}`,
	`/v1/heroes/stats_by_role?rank=${rank}`,
];
const HOME_ROUTES = [
	"/v1/heroes?include=meta&limit=500",
	`/v1/heroes?include=meta&limit=500&rank=${BOARD_DEFAULT_RANK}`,
	`/v1/heroes/meta?name=all&rank=${BOARD_DEFAULT_RANK}`,
	"/v1/wikis/names",
];

const open = async (page: Page, path: string) => {
	await page.goto(path);
	await page.waitForLoadState("networkidle");
};

const answerWith = (request: APIRequestContext, route: string, answer: string) =>
	request.get(`http://127.0.0.1:${FIXTURE_PORT}/__answer`, { params: { route, with: answer } });

for (const [path, routes] of [
	["/tier-list", [TABLE(EMPTY_RANK)]],
	["/stats", [TABLE(EMPTY_RANK)]],
	["/meta", metaRoutes(EMPTY_RANK)],
	["/counters", [MATCHUPS(EMPTY_RANK), TABLE(EMPTY_RANK)]],
	["/heroes/edith", [`/v1/heroes/edith/${EMPTY_RANK}`, RATES(EMPTY_RANK), "/v1/wikis/names"]],
] as const) {
	test(`${path} says the stats of an empty rank are not in yet`, async ({
		page,
		expectApiRoutes,
	}) => {
		expectApiRoutes(...routes);

		await open(page, `${path}?rank=${EMPTY_RANK}`);

		await expect(page.getByRole("main").getByText(SENTENCE)).toBeVisible();
		await expect(page.getByRole("searchbox", { name: "Search heroes" })).toHaveCount(0);
		await expect(page.getByRole("table")).toHaveCount(0);
		await expect(page.getByText("Win Rate", { exact: true })).toHaveCount(0);
	});
}

test("the rank picker lists every rank, and an empty one can be left again", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(TABLE(BOARD_DEFAULT_RANK), TABLE(EMPTY_RANK));
	await open(page, "/tier-list");
	const picker = page.getByRole("combobox");

	await picker.press("Enter");
	await expect(page.getByRole("option")).toHaveText(LABELS);
	await page.getByRole("option", { name: EMPTY_LABEL }).press("Enter");

	await expect(page).toHaveURL(new RegExp(`rank=${EMPTY_RANK}$`));
	await expect(page.getByText(SENTENCE)).toBeVisible();

	await picker.press("Enter");
	await page.getByRole("option", { name: rankLabel(BOARD_DEFAULT_RANK) }).press("Enter");

	await expect(page.getByRole("heading", { name: /^S tier/ })).toBeVisible();
	await expect(page.getByText(SENTENCE)).toHaveCount(0);
});

test("a hero page offers every rank", async ({ page, expectApiRoutes }) => {
	expectApiRoutes(`/v1/heroes/edith/${DEFAULT_RANK}`, RATES(DEFAULT_RANK), "/v1/wikis/names");
	await open(page, "/heroes/edith");

	await page.getByRole("combobox").press("Enter");
	await expect(page.getByRole("option")).toHaveText(LABELS);
});

test("the home page picker lists every rank and names the empty one", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(...HOME_ROUTES, `/v1/heroes?include=meta&limit=500&rank=${EMPTY_RANK}`);
	await open(page, "/");

	await page.getByRole("combobox").click();
	await expect(page.getByRole("option")).toHaveText(LABELS);
	await page.getByRole("option", { name: EMPTY_LABEL }).click();

	await expect(page.getByText(SENTENCE)).toBeVisible();
});

test("the counter picker waits for the hero rates as well as the matchups", async ({
	page,
	request,
	expectApiRoutes,
}) => {
	expectApiRoutes(MATCHUPS(BOARD_DEFAULT_RANK), TABLE(BOARD_DEFAULT_RANK));
	await answerWith(request, TABLE(BOARD_DEFAULT_RANK), "empty");

	await open(page, "/counters?enemies=miya");

	await expect(
		page.getByText(`The stats for ${rankLabel(BOARD_DEFAULT_RANK)} rank are not in yet.`),
	).toBeVisible();
});

test("a hero page shows the rates of a rank that has no history yet", async ({
	page,
	expectApiRoutes,
}) => {
	expectApiRoutes(`/v1/heroes/chang'e/${EMPTY_RANK}`, RATES(EMPTY_RANK), "/v1/wikis/names");

	await open(page, `/heroes/chang'e?rank=${EMPTY_RANK}`);

	await expect(page.getByText("Win Rate", { exact: true }).first()).toBeVisible();
	await expect(page.getByRole("heading", { name: /over time$/ })).toHaveCount(0);
	await expect(page.getByText(SENTENCE)).toHaveCount(0);
});
