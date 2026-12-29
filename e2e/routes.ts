export type ApiRoute = {
	path: string;
	query?: Record<string, string>;
	status?: number;
	ignoreKeys?: readonly string[];
};

// These are `url_name` values, which is the form the site puts in API paths.
const HEROES = ["edith", "chang'e", "yi_sun-shin", "x.borg", "popol_and_kupa"] as const;
const RANKS = ["overall", "glory"] as const;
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
	...RANKS.flatMap((rank) => [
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
	{ path: "/v1/heroes/nobody/overall", status: 404 },
	{ path: "/v1/heroes/assets/nobody", status: 404 },
	{ path: "/v1/wikis" },
	...LORES.map((lore) => ({ path: `/v1/wikis/${lore}` })),
	// The API folds this spelling onto chang'e.
	{ path: "/v1/heroes/assets/chang_e" },
	{ path: "/v1/wikis/chang_e" },
	{ path: "/v1/wikis/nobody", status: 404 },
	{ path: "/v1/wikis/names" },
	// Sora has a hero page and no lore.
	{ path: "/v1/heroes/sora/overall" },
];
