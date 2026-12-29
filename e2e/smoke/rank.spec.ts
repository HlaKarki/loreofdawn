import { expect, test } from "./test";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK, type RankId } from "../../packages/utils/src/ranks";
import { BOARD_LABEL, DEFAULT_LABEL, RANK_NAME } from "./fixtures";

const metaRoutes = (rank: RankId) => [
	`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${rank}&sort=-win_rate,pick_rate`,
	`/v1/heroes?include=meta&limit=3&rank=${rank}&sort=-ban_rate,-win_rate,-pick_rate`,
	`/v1/heroes/quadrant_data?rank=${rank}`,
	`/v1/heroes/stats_by_role?rank=${rank}`,
];

for (const [path, routes] of [
	["/tier-list", [`/v1/heroes/table?rank=${DEFAULT_RANK}`]],
	[
		"/counters",
		[`/v1/heroes/matchups?rank=${DEFAULT_RANK}`, `/v1/heroes/table?rank=${DEFAULT_RANK}`],
	],
	["/stats", [`/v1/heroes/table?rank=${DEFAULT_RANK}`]],
	["/meta", metaRoutes(DEFAULT_RANK)],
] as const) {
	test(`${path} reads a rank in any capitals`, async ({ page, request, expectApiRoutes }) => {
		expectApiRoutes(...routes);

		const response = await request.get(`${path}?rank=${DEFAULT_RANK.toUpperCase()}`, {
			maxRedirects: 0,
		});
		expect(response.status()).toBe(200);

		await page.goto(`${path}?rank=${DEFAULT_LABEL}`);
		await page.waitForLoadState("networkidle");
		await expect(page.getByRole("combobox").filter({ hasText: RANK_NAME })).toHaveText(
			DEFAULT_LABEL,
		);
	});
}

test("a hero page reads a rank in any capitals", async ({ page, request, expectApiRoutes }) => {
	expectApiRoutes(`/v1/heroes/edith/${BOARD_DEFAULT_RANK}`, "/v1/wikis/names");

	const response = await request.get(`/heroes/edith?rank=${BOARD_DEFAULT_RANK.toUpperCase()}`, {
		maxRedirects: 0,
	});
	expect(response.status()).toBe(200);

	await page.goto(`/heroes/edith?rank=${BOARD_LABEL}`);
	await page.waitForLoadState("networkidle");
	await expect(page.getByRole("button", { name: BOARD_LABEL, exact: true })).toHaveClass(
		/bg-amber-500/,
	);
	await expect(page.getByRole("button", { name: DEFAULT_LABEL, exact: true })).not.toHaveClass(
		/bg-amber-500/,
	);
	await expect(
		page.getByRole("main").getByRole("link", { name: "Counters", exact: true }),
	).toHaveAttribute("href", `/counters?enemies=edith&rank=${BOARD_DEFAULT_RANK}`);
});

// The router parses `?rank=1` as a number, which a string only schema rejects with a 500.
for (const [path, routes] of [
	["/stats", [`/v1/heroes/table?rank=${BOARD_DEFAULT_RANK}`]],
	["/meta", metaRoutes(BOARD_DEFAULT_RANK)],
	["/heroes/edith", [`/v1/heroes/edith/${DEFAULT_RANK}`, "/v1/wikis/names"]],
] as const) {
	test(`${path} survives a numeric rank`, async ({ request, expectApiRoutes }) => {
		expectApiRoutes(...routes);

		const response = await request.get(`${path}?rank=1`, { maxRedirects: 0 });
		expect(response.status()).toBe(200);
	});
}
