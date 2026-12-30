import type { MlMatchupSummary } from "@repo/database";
import { Link } from "@tanstack/react-router";
import { Img } from "@/components/img";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatPercentage } from "@/features/stats/table-styles";
import { resolveImageSrc } from "@/lib/images";
import { cn, tidyLabel, toUrlName } from "@/lib/utils";

const LISTS = [
	{ key: "best_counter", title: "Countered By" },
	{ key: "worst_counter", title: "Best Against" },
	{ key: "most_compatible", title: "Best Teammates" },
	{ key: "least_compatible", title: "Worst Teammates" },
] as const;

function StatLabel({ abbr, full, value }: { abbr: string; full: string; value: string }) {
	return (
		<>
			<Popover>
				<PopoverTrigger asChild>
					<span className="relative z-10 cursor-help sm:hidden">
						<span className="text-muted-foreground">{abbr}</span>{" "}
						<span className="font-medium text-foreground">{value}</span>
					</span>
				</PopoverTrigger>
				<PopoverContent className="w-auto p-2">
					<p className="text-xs">{full}</p>
				</PopoverContent>
			</Popover>
			<span className="hidden sm:inline">
				<span className="text-muted-foreground">{full}</span>{" "}
				<span className="font-medium text-foreground">{value}</span>
			</span>
		</>
	);
}

export const HeroMatchup = ({
	data,
	name,
	rank,
}: {
	data: MlMatchupSummary;
	name: string;
	rank: string;
}) => {
	if (!LISTS.some(({ key }) => data[key]?.length)) return null;

	return (
		<div>
			<p className="mb-3 text-sm text-muted-foreground">
				The large number is how much each matchup or pairing changes {name}'s win rate.
			</p>
			<div className="grid gap-6 lg:grid-cols-2 lg:gap-x-8">
				{LISTS.map(({ key, title }) =>
					data[key]?.length ? (
						<section key={key} aria-labelledby={key}>
							<h2 id={key} className="mb-1 text-lg font-semibold">
								{title}
							</h2>
							<ul className="divide-y border-y">
								{data[key].slice(0, 5).map((hero) => (
									<li key={hero.id} className="relative flex items-center gap-3 py-1.5">
										<Img
											src={resolveImageSrc(hero.image)}
											alt=""
											width={40}
											height={40}
											className="size-10 shrink-0 rounded-lg bg-muted object-cover"
										/>
										<div className="min-w-0 flex-1">
											{/* The link stretches over the row, which leaves the stat popovers outside the anchor. */}
											<Link
												to="/heroes/$hero"
												params={{ hero: toUrlName(hero.name) }}
												search={{ rank }}
												className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-md hover:after:bg-accent/30 focus-visible:after:ring-2 focus-visible:after:ring-brand"
											>
												{tidyLabel(hero.name)}
											</Link>
											<div className="flex gap-2 text-xs">
												<StatLabel
													abbr="WR"
													full="Win Rate"
													value={formatPercentage(hero.win_rate)}
												/>
												<StatLabel
													abbr="PR"
													full="Pick Rate"
													value={formatPercentage(hero.pick_rate)}
												/>
											</div>
										</div>
										<span
											className={cn(
												"text-lg font-bold tabular-nums",
												hero.increase_win_rate < 0 ? "text-destructive" : "text-brand",
											)}
										>
											{hero.increase_win_rate > 0 && "+"}
											{formatPercentage(hero.increase_win_rate)}
										</span>
									</li>
								))}
							</ul>
						</section>
					) : null,
				)}
			</div>
		</div>
	);
};
