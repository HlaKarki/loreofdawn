// Pickers show this order, and `bigrank` is the game API's own number for the rank.
export const RANKS = [
	{ id: "overall", bigrank: 101, label: "Overall" },
	{ id: "epic", bigrank: 5, label: "Epic" },
	{ id: "legend", bigrank: 6, label: "Legend" },
	{ id: "mythic", bigrank: 7, label: "Mythic" },
	{ id: "honor", bigrank: 8, label: "Honor" },
	{ id: "glory", bigrank: 9, label: "Glory" },
] as const;

export type Rank = (typeof RANKS)[number];
export type RankId = Rank["id"];

export const RANK_IDS: readonly RankId[] = RANKS.map((rank) => rank.id);

export const DEFAULT_RANK: RankId = "overall";
// The site pages that compare heroes against each other open here.
export const BOARD_DEFAULT_RANK: RankId = "glory";

export const isRankId = (value: string): value is RankId => RANKS.some((rank) => rank.id === value);

export const rankByBigrank = (bigrank: number): Rank | undefined =>
	RANKS.find((rank) => rank.bigrank === bigrank);

export const rankLabel = (id: RankId): string => RANKS.find((rank) => rank.id === id)!.label;
