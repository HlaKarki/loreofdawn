import type { MlMetaSummary } from "@repo/database";
import { tierize } from "@/features/tier-list/tierize";

export const tierOf = (rows: readonly MlMetaSummary[], urlName: string) => {
	const found = tierize(
		rows.map((row) => ({
			name: row.name,
			urlName: row.url_name,
			winRate: row.win_rate,
			banRate: row.ban_rate,
			pickRate: row.pick_rate,
		})),
	).find((entry) => entry.hero.urlName === urlName);

	return found ? { tier: found.tier, rare: found.rare } : null;
};
