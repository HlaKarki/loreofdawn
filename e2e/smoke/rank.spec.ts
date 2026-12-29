import { expect, test } from "./test";

const metaRoutes = (rank: "overall" | "glory") => [
	`/v1/heroes?filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_ban_rate=0.01&filter.min_win_rate=0.52&include=meta&limit=3&rank=${rank}&sort=-win_rate,pick_rate`,
	`/v1/heroes?include=meta&limit=3&rank=${rank}&sort=-ban_rate,-win_rate,-pick_rate`,
	`/v1/heroes/quadrant_data?rank=${rank}`,
	`/v1/heroes/stats_by_role?rank=${rank}`,
];

for (const [path, routes] of [
	["/tier-list", ["/v1/heroes/table?rank=overall"]],
	["/counters", ["/v1/heroes/matchups?rank=overall", "/v1/heroes/table?rank=overall"]],
	["/stats", ["/v1/heroes/table?rank=overall"]],
	["/meta", metaRoutes("overall")],
] as const) {
	test(`${path} reads a rank in any capitals`, async ({ page, request, expectApiRoutes }) => {
		expectApiRoutes(...routes);

		const response = await request.get(`${path}?rank=OVERALL`, { maxRedirects: 0 });
		expect(response.status()).toBe(200);

		await page.goto(`${path}?rank=Overall`);
		await page.waitForLoadState("networkidle");
		await expect(page.getByRole("combobox").filter({ hasText: /^(Overall|Glory)$/ })).toHaveText(
			"Overall",
		);
	});
}

test("a hero page reads a rank in any capitals", async ({ page, request, expectApiRoutes }) => {
	expectApiRoutes("/v1/heroes/edith/glory", "/v1/wikis/names");

	const response = await request.get("/heroes/edith?rank=GLORY", { maxRedirects: 0 });
	expect(response.status()).toBe(200);

	await page.goto("/heroes/edith?rank=Glory");
	await page.waitForLoadState("networkidle");
	await expect(page.getByRole("button", { name: "Glory", exact: true })).toHaveClass(
		/bg-amber-500/,
	);
	await expect(page.getByRole("button", { name: "Overall", exact: true })).not.toHaveClass(
		/bg-amber-500/,
	);
	await expect(
		page.getByRole("main").getByRole("link", { name: "Counters", exact: true }),
	).toHaveAttribute("href", "/counters?enemies=edith&rank=glory");
});

// The router parses `?rank=1` as a number, which a string only schema rejects with a 500.
for (const [path, routes] of [
	["/stats", ["/v1/heroes/table?rank=glory"]],
	["/meta", metaRoutes("glory")],
	["/heroes/edith", ["/v1/heroes/edith/overall", "/v1/wikis/names"]],
] as const) {
	test(`${path} survives a numeric rank`, async ({ request, expectApiRoutes }) => {
		expectApiRoutes(...routes);

		const response = await request.get(`${path}?rank=1`, { maxRedirects: 0 });
		expect(response.status()).toBe(200);
	});
}
