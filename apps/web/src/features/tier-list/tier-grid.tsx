import { HeroTile } from "@/components/hero-tile";
import { formatPercentage } from "@/features/stats/table-styles";
import { cn } from "@/lib/utils";
import { RARE_LABEL, TIERS, type Rates, type TierEntry } from "./tierize";

type TileHero = Rates & { urlName: string; image: string };

export function TierGrid({ entries, rank }: { entries: TierEntry<TileHero>[]; rank: string }) {
	return TIERS.map((tier) => {
		const inTier = entries.filter((entry) => entry.tier === tier);

		return (
			<section key={tier} aria-labelledby={`tier-${tier}`}>
				<h2
					id={`tier-${tier}`}
					className="sticky top-16 z-10 flex items-center gap-2 border-b bg-background py-2"
				>
					<span
						className={cn(
							"grid size-7 place-items-center rounded-md text-base font-bold",
							tier === "S" ? "bg-brand text-brand-foreground" : "bg-secondary",
						)}
					>
						{tier}
					</span>
					<span className="sr-only">tier</span>
					<span className="text-sm font-normal text-muted-foreground tabular-nums">
						{inTier.length === 1 ? "1 hero" : `${inTier.length} heroes`}
					</span>
				</h2>
				{inTier.length > 0 && (
					<ul className="grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-y-2 pt-2 pb-4 sm:grid-cols-[repeat(auto-fill,minmax(5rem,1fr))]">
						{inTier.map(({ hero, rare }) => (
							<li key={hero.urlName}>
								<HeroTile name={hero.name} urlName={hero.urlName} image={hero.image} rank={rank}>
									<span className="text-sm font-semibold tabular-nums">
										{formatPercentage(hero.winRate)}
										<span className="sr-only"> win rate</span>
									</span>
									{rare && (
										<span className="text-[0.6875rem] leading-tight whitespace-nowrap text-muted-foreground">
											{RARE_LABEL}
										</span>
									)}
								</HeroTile>
							</li>
						))}
					</ul>
				)}
			</section>
		);
	});
}
