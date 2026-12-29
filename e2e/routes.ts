import { BOARD_DEFAULT_RANK, DEFAULT_RANK, RANK_IDS } from "../packages/utils/src/ranks";

export type ApiRoute = {
	path: string;
	query?: Record<string, string>;
	status?: number;
	ignoreKeys?: readonly string[];
};

// These are `url_name` values, which is the form the site puts in API paths.
const HEROES = ["edith", "chang'e", "yi_sun-shin", "x.borg", "popol_and_kupa"] as const;
// Answers are saved for the two ranks the pages open on, to keep the files small.
const SAVED_RANKS = [DEFAULT_RANK, BOARD_DEFAULT_RANK];
const LORES = ["edith", "chang'e"] as const;

const heroQueries = (rank: string): ApiRoute[] => [
	{ path: "/v1/heroes", query: { limit: "500", include: "meta", rank } },
	{
		path: "/v1/heroes",
		query: { limit: "3", sort: "-ban_rate,-win_rate,-pick_rate", include: "meta", rank },
	},
	{
		path: "/v1/heroes",
		query: {
			limit: "3",
			sort: "-win_rate,pick_rate",
			"filter.min_ban_rate": "0.01",
			"filter.max_ban_rate": "0.08",
			"filter.max_pick_rate": "0.05",
			"filter.min_win_rate": "0.52",
			include: "meta",
			rank,
		},
	},
];

export const API_ROUTES: readonly ApiRoute[] = [
	{ path: "/", ignoreKeys: ["timestamp"] },
	{ path: "/v1/heroes/list" },
	{ path: "/v1/heroes", query: { limit: "500" } },
	{ path: "/v1/heroes", query: { limit: "500", include: "meta" } },
	{ path: "/v1/heroes", query: { name: "edith", include: "matchups,graph" } },
	{ path: "/v1/heroes", query: { "filter.roles": "tank", sort: "-win_rate", include: "meta" } },
	...SAVED_RANKS.flatMap((rank) => [
		...heroQueries(rank),
		{ path: "/v1/heroes/meta", query: { name: "all", rank } },
		{ path: "/v1/heroes/table", query: { rank } },
		{ path: "/v1/heroes/matchups", query: { rank } },
		{ path: "/v1/heroes/quadrant_data", query: { rank } },
		{ path: "/v1/heroes/stats_by_role", query: { rank } },
		...HEROES.flatMap((hero) => [
			{ path: `/v1/heroes/${hero}/${rank}` },
			{ path: "/v1/heroes/meta", query: { name: hero, rank } },
		]),
	]),
	...HEROES.map((hero) => ({ path: `/v1/heroes/assets/${hero}` })),
	{ path: "/v1/heroes/meta", status: 400 },
	{ path: `/v1/heroes/nobody/${DEFAULT_RANK}`, status: 404 },
	{ path: "/v1/heroes/assets/nobody", status: 404 },
	{ path: "/v1/wikis" },
	...LORES.map((lore) => ({ path: `/v1/wikis/${lore}` })),
	// The API folds this spelling onto chang'e.
	{ path: "/v1/heroes/assets/chang_e" },
	{ path: "/v1/wikis/chang_e" },
	{ path: "/v1/wikis/nobody", status: 404 },
	{ path: "/v1/wikis/names" },
	// Sora has a hero page and no lore.
	{ path: `/v1/heroes/sora/${DEFAULT_RANK}` },
];

// Stands for a rank the sync has not filled yet, so nothing for it is saved on disk.
export const EMPTY_RANK = RANK_IDS.find((id) => !SAVED_RANKS.includes(id))!;

export type BuiltRoute = ApiRoute & { answer: (saved: (path: string) => object) => unknown };

const emptyHero = (hero: string, missing: object): BuiltRoute => ({
	path: `/v1/heroes/${hero}/${EMPTY_RANK}`,
	answer: (saved) => ({ ...saved(`/v1/heroes/${hero}/${DEFAULT_RANK}`), ...missing }),
});

const emptyList = (route: ApiRoute): BuiltRoute => ({ ...route, answer: () => [] });

export const EMPTY_RANK_ROUTES: readonly BuiltRoute[] = [
	...heroQueries(EMPTY_RANK).map(emptyList),
	emptyList({ path: "/v1/heroes/meta", query: { name: "all", rank: EMPTY_RANK } }),
	emptyList({ path: "/v1/heroes/table", query: { rank: EMPTY_RANK } }),
	emptyList({ path: "/v1/heroes/matchups", query: { rank: EMPTY_RANK } }),
	emptyList({ path: "/v1/heroes/quadrant_data", query: { rank: EMPTY_RANK } }),
	{
		path: "/v1/heroes/stats_by_role",
		query: { rank: EMPTY_RANK },
		answer: () => ({ data: [] }),
	},
	emptyHero("edith", { meta: null, matchups: null, graph: null }),
	// Part way through a sync, the rates are stored and the history is not.
	emptyHero("chang'e", { graph: null }),
];
