export type Rates = {
	name: string;
	winRate: number;
	banRate: number;
	pickRate: number;
};

export const BAN_WEIGHT = 0.05;
export const PICK_WEIGHT = 0.5;
export const RARE_PICK_RATE = 0.003;
export const RARE_LABEL = "rarely picked";
export const EVEN_WIN_RATE = 0.5;

export const TIER_PERCENTS = { S: 8, A: 17, B: 35, C: 25, D: 15 } as const;

export type Tier = keyof typeof TIER_PERCENTS;

export const TIERS = Object.keys(TIER_PERCENTS) as Tier[];

export type TierEntry<T extends Rates> = { tier: Tier; hero: T; rare: boolean };

// Nobody can pick a banned hero, so the floor shrinks as the ban rate grows.
export const isRarelyPicked = (pickRate: number, banRate: number) =>
	pickRate < RARE_PICK_RATE * (1 - banRate);

const score = ({ winRate, banRate, pickRate }: Rates) =>
	winRate - EVEN_WIN_RATE + BAN_WEIGHT * banRate + PICK_WEIGHT * pickRate;

export function tierize<T extends Rates>(rows: readonly T[]): TierEntry<T>[] {
	const sorted = [...rows].sort(
		(a, b) => score(b) - score(a) || a.name.localeCompare(b.name, "en-US"),
	);
	let percent = 0;
	const ends = TIERS.map((tier) => {
		percent += TIER_PERCENTS[tier];
		// Rounding alone leaves S empty under 7 heroes.
		return { tier, end: Math.max(1, Math.round((sorted.length * percent) / 100)) };
	});

	return sorted.map((hero, place) => {
		const rare = isRarelyPicked(hero.pickRate, hero.banRate);
		const placed = ends.find(({ end }) => place < end)!.tier;
		const barredFromS = rare || hero.winRate < EVEN_WIN_RATE;
		return { tier: barredFromS && placed === "S" ? "A" : placed, hero, rare };
	});
}
