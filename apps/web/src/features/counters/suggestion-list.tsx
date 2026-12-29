import { Link } from "@tanstack/react-router";
import { Img } from "@/components/img";
import { formatPercentage } from "@/features/stats/table-styles";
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
	return (
		<ol aria-label="Suggested heroes" className="divide-y border-y">
			{suggestions.map(({ hero, total, against }) => (
				<li key={hero.urlName}>
					<Link
						to="/heroes/$hero"
						params={{ hero: hero.urlName }}
						search={{ rank }}
						className="flex items-center gap-2 rounded-md py-1.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset active:bg-accent"
					>
						<Img
							src={hero.image}
							alt=""
							width={40}
							height={40}
							className="size-10 rounded-lg bg-muted object-cover"
						/>
						<div className="min-w-0 flex-1">
							<div className="flex items-baseline justify-between gap-2">
								<span className="truncate font-medium">{hero.name}</span>
								<span className="text-lg leading-tight font-bold tabular-nums">
									{signed(total)}
									<span className="sr-only"> total</span>
								</span>
							</div>
							<ul className="mt-0.5 grid grid-cols-5 gap-x-0.5">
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
												<span className="text-[0.6875rem] font-semibold text-brand tabular-nums sm:text-xs">
													{signed(change)}
												</span>
											)}
										</li>
									);
								})}
							</ul>
						</div>
					</Link>
				</li>
			))}
		</ol>
	);
}
