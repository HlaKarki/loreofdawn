import { describe, expect, it } from "vitest";
import { BOARD_DEFAULT_RANK, RANK_IDS } from "@repo/utils";
import { createApi, HERO_NOT_FOUND } from "./helpers/api";
import { HEROES, metaRow, type SeedHero } from "./helpers/seed";

type Rated = { win_rate: number };
type Joined = { meta: Rated };

const edith = HEROES.filter((hero) => hero.urlName === "edith");
const nothing = { status: 200, body: [] as unknown };

const ROUTES: {
	route: string;
	path: (rank: string) => string;
	heroes: readonly SeedHero[];
	winRates: (body: unknown) => number[];
	unknownRank: { status: number; body: unknown };
}[] = [
	{
		route: "/v1/heroes",
		path: (rank) => `/v1/heroes?rank=${rank}`,
		heroes: HEROES,
		winRates: (body) => (body as Joined[]).map((row) => row.meta.win_rate),
		unknownRank: nothing,
	},
	{
		route: "/v1/heroes/:name/:rank",
		path: (rank) => `/v1/heroes/edith/${rank}`,
		heroes: edith,
		winRates: (body) => [(body as Joined).meta.win_rate],
		unknownRank: HERO_NOT_FOUND,
	},
	{
		route: "/v1/heroes/meta for every hero",
		path: (rank) => `/v1/heroes/meta?name=all&rank=${rank}`,
		heroes: HEROES,
		winRates: (body) => (body as Rated[]).map((row) => row.win_rate),
		unknownRank: nothing,
	},
	{
		route: "/v1/heroes/meta for one hero",
		path: (rank) => `/v1/heroes/meta?name=edith&rank=${rank}`,
		heroes: edith,
		winRates: (body) => (body as Rated[]).map((row) => row.win_rate),
		unknownRank: nothing,
	},
	{
		route: "/v1/heroes/table",
		path: (rank) => `/v1/heroes/table?rank=${rank}`,
		heroes: HEROES,
		winRates: (body) => (body as Joined[]).map((row) => row.meta.win_rate),
		unknownRank: nothing,
	},
	{
		route: "/v1/heroes/quadrant_data",
		path: (rank) => `/v1/heroes/quadrant_data?rank=${rank}`,
		heroes: HEROES,
		winRates: (body) => (body as { winRate: number }[]).map((row) => row.winRate),
		unknownRank: nothing,
	},
	{
		route: "/v1/heroes/stats_by_role",
		path: (rank) => `/v1/heroes/stats_by_role?rank=${rank}`,
		// Edith is the only tank, so the tank average is her own win rate.
		heroes: edith,
		winRates: (body) =>
			(body as { data: { role: string; averageWinRate: number }[] }).data
				.filter((row) => row.role === "tank")
				.map((row) => row.averageWinRate),
		unknownRank: { status: 200, body: { data: [] } },
	},
];

const percent = (rates: number[]) => rates.map((rate) => Math.round(rate * 100)).sort();

describe.each(ROUTES)("the rank on $route", ({ path, heroes, winRates, unknownRank }) => {
	it.each(["%25", "_lory"])("treats %s as an unknown rank", async (wildcard) => {
		const { get } = createApi();

		expect(await get(path(wildcard))).toEqual(unknownRank);
	});

	it.each([
		...RANK_IDS.map((rank) => [rank, rank] as const),
		[BOARD_DEFAULT_RANK.toUpperCase(), BOARD_DEFAULT_RANK] as const,
	])("returns the %s stats", async (rank, stored) => {
		const { get } = createApi();

		const { status, body } = await get(path(rank));

		expect(status).toBe(200);
		expect(percent(winRates(body))).toEqual(
			percent(heroes.map((hero) => metaRow(hero, stored).win_rate)),
		);
	});
});
