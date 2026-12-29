export type Rates = {
	name: string;
	winRate: number;
	banRate: number;
	pickRate: number;
};

// Even a 100% ban rate adds only 5 points, under the S cutoff of about 6 when these were set.
export const BAN_WEIGHT = 0.05;
export const PICK_WEIGHT = 0.5;
export const RARE_PICK_RATE = 0.003;

export const TIER_PERCENTS = { S: 8, A: 17, B: 35, C: 25, D: 15 } as const;

export type Tier = keyof typeof TIER_PERCENTS;

export const TIERS = Object.keys(TIER_PERCENTS) as Tier[];

export type TierEntry<T extends Rates> = { tier: Tier; hero: T; rare: boolean };

const score = ({ winRate, banRate, pickRate }: Rates) =>
	winRate - 0.5 + BAN_WEIGHT * banRate + PICK_WEIGHT * pickRate;

export function tierize<T extends Rates>(rows: readonly T[]): TierEntry<T>[] {
	const sorted = [...rows].sort(
		(a, b) => score(b) - score(a) || a.name.localeCompare(b.name, "en-US"),
	);
	let percent = 0;
	const ends = TIERS.map((tier) => {
		percent += TIER_PERCENTS[tier];
		return { tier, end: Math.round((sorted.length * percent) / 100) };
	});

	return sorted.map((hero, place) => {
		const rare = hero.pickRate < RARE_PICK_RATE;
		const placed = ends.find(({ end }) => place < end)!.tier;
		return { tier: rare && placed === "S" ? "A" : placed, hero, rare };
	});
}
