import type { ConsolidatedHeroOptional } from "@repo/database";

type HeroProfile = ConsolidatedHeroOptional["profile"];
type HeroMeta = ConsolidatedHeroOptional["meta"];

export type StatsTableHero = {
	profile: Pick<HeroProfile, "name" | "url_name" | "difficulty"> & {
		images: Pick<HeroProfile["images"], "squarehead" | "squarehead_big" | "head" | "head_big">;
		roles: Array<Pick<HeroProfile["roles"][number], "title">>;
		lanes: Array<Pick<HeroProfile["lanes"][number], "title">>;
	};
	meta: Pick<HeroMeta, "win_rate" | "ban_rate" | "pick_rate" | "updatedAt">;
};

export const toStatsTableHero = ({ profile, meta }: ConsolidatedHeroOptional): StatsTableHero => ({
	profile: {
		name: profile.name,
		url_name: profile.url_name,
		difficulty: profile.difficulty,
		images: {
			squarehead: profile.images.squarehead,
			squarehead_big: profile.images.squarehead_big,
			head: profile.images.head,
			head_big: profile.images.head_big,
		},
		roles: profile.roles.map(({ title }) => ({ title })),
		lanes: profile.lanes.map(({ title }) => ({ title })),
	},
	meta: {
		win_rate: meta.win_rate,
		ban_rate: meta.ban_rate,
		pick_rate: meta.pick_rate,
		updatedAt: meta.updatedAt,
	},
});
