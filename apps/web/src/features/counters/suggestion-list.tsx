import { Link } from "@tanstack/react-router";
import { Img } from "@/components/img";
import { formatPercentage } from "@/features/stats/table-styles";
import { RARE_LABEL } from "@/features/tier-list/tierize";
import { cn } from "@/lib/utils";
import type { PickableHero } from "./pick-link";
import type { Suggestion } from "./suggest";

const signed = (change: number) => `${change > 0 ? "+" : ""}${formatPercentage(change)}`;

export function SuggestionList({
	suggestions,
	enemies,
	rank,
}: {
	suggestions: (Suggestion & { hero: PickableHero })[];
	enemies: PickableHero[];
	rank: string;
}) {
	// Past 3 enemies, a value like +15.5% only fits on a phone when the values take the whole row.
	const crowded = enemies.length > 3;

	return (
		<ol aria-label="Suggested heroes" className="divide-y border-y">
			{suggestions.map(({ hero, total, against }) => (
				<li key={hero.urlName}>
					<Link
						to="/heroes/$hero"
						params={{ hero: hero.urlName }}
						search={{ rank }}
						className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 rounded-md py-1.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset active:bg-accent"
					>
						<Img
							src={hero.image}
							alt=""
							width={40}
							height={40}
							className={cn(
								"rounded-lg bg-muted object-cover",
								crowded ? "size-8 sm:row-span-2 sm:size-10" : "row-span-2 size-10",
							)}
						/>
						<span className="flex min-w-0 items-baseline gap-2">
							<span className="truncate font-medium">{hero.name}</span>
							{hero.rare && (
								<span className="shrink-0 text-[0.6875rem] text-muted-foreground">
									{RARE_LABEL}
								</span>
							)}
						</span>
						<span className="text-lg leading-tight font-bold tabular-nums">
							{signed(total)}
							<span className="sr-only"> total</span>
						</span>
						<ul
							className={cn(
								"mt-0.5 grid gap-x-0.5",
								crowded
									? "col-span-3 grid-cols-5 sm:col-span-2 sm:col-start-2"
									: "col-span-2 col-start-2 grid-cols-3 sm:grid-cols-5",
							)}
						>
							{enemies.map((enemy, place) => {
								const change = against[place];
								return (
									<li key={enemy.urlName} className="flex items-center gap-0.5 whitespace-nowrap">
										<Img
											src={enemy.image}
											alt={`against ${enemy.name}`}
											width={18}
											height={18}
											className="size-4.5 shrink-0 rounded bg-muted object-cover"
										/>
										{change === null ? (
											<span className="text-[0.6875rem] text-muted-foreground">no data</span>
										) : (
											<span
												className={cn(
													"text-[0.6875rem] font-semibold tabular-nums sm:text-xs",
													change < 0 ? "text-destructive" : "text-brand",
												)}
											>
												{signed(change)}
											</span>
										)}
									</li>
								);
							})}
						</ul>
					</Link>
				</li>
			))}
		</ol>
	);
}
