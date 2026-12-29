import { Link } from "@tanstack/react-router";
import type { MlMatchupSummary } from "@repo/database";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { tidyLabel, toUrlName } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Img } from "@/components/img";
import { resolveImageSrc } from "@/lib/images";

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

// The link stretches over the whole row, which leaves the stat popovers outside the anchor.
function HeroName({ name, rank }: { name: string; rank: string }) {
	return (
		<Link
			to="/heroes/$hero"
			params={{ hero: toUrlName(name) }}
			search={{ rank }}
			className="font-medium after:absolute after:inset-0"
		>
			{tidyLabel(name)}
		</Link>
	);
}

export const HeroMatchup = ({ data, rank }: { data: MlMatchupSummary; rank: string }) => {
	return (
		<div className="grid gap-6 lg:grid-cols-2">
			{data.most_compatible && data.most_compatible.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle>Best Teammates</CardTitle>
						<CardDescription>Heroes with highest win rate together</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="space-y-2">
							{data.most_compatible.slice(0, 5).map((teammate) => (
								<div
									key={teammate.id}
									className="relative flex items-center gap-3 rounded-lg border bg-card/50 p-3 transition-colors hover:bg-accent/30"
								>
									<div className="relative h-12 w-12 shrink-0">
										<Img
											src={resolveImageSrc(teammate.image)}
											alt={tidyLabel(teammate.name)}
											sizes="256px"
											className="absolute inset-0 h-full w-full object-cover"
										/>
									</div>
									<div className="flex-1">
										<div>
											<HeroName name={teammate.name} rank={rank} />
										</div>
										<div className="flex gap-2 text-xs">
											<StatLabel
												abbr="WR"
												full="Win Rate"
												value={`${(teammate.win_rate * 100).toFixed(1)}%`}
											/>
											<StatLabel
												abbr="PR"
												full="Pick Rate"
												value={`${(teammate.pick_rate * 100).toFixed(1)}%`}
											/>
										</div>
									</div>
									<div className="text-right">
										<div className="text-sm font-semibold text-green-500">
											+{(teammate.increase_win_rate * 100).toFixed(1)}%
										</div>
									</div>
								</div>
							))}
						</div>
					</CardContent>
				</Card>
			)}

			{data.worst_counter && data.worst_counter.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle>Best Against</CardTitle>
						<CardDescription>Heroes this hero performs well against</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="space-y-2">
							{data.worst_counter.slice(0, 5).map((counter) => (
								<div
									key={counter.id}
									className="relative flex items-center gap-3 rounded-lg border bg-card/50 p-3 transition-colors hover:bg-accent/30"
								>
									<div className="relative h-12 w-12 shrink-0">
										<Img
											src={resolveImageSrc(counter.image)}
											alt={tidyLabel(counter.name)}
											sizes="256px"
											className="absolute inset-0 h-full w-full object-cover"
										/>
									</div>
									<div className="flex-1">
										<div>
											<HeroName name={counter.name} rank={rank} />
										</div>
										<div className="flex gap-2 text-xs">
											<StatLabel
												abbr="WR"
												full="Win Rate"
												value={`${(counter.win_rate * 100).toFixed(1)}%`}
											/>
											<StatLabel
												abbr="PR"
												full="Pick Rate"
												value={`${(counter.pick_rate * 100).toFixed(1)}%`}
											/>
										</div>
									</div>
									<div className="text-right">
										<div className="text-sm font-semibold text-green-500">
											+{(counter.increase_win_rate * 100).toFixed(1)}%
										</div>
									</div>
								</div>
							))}
						</div>
					</CardContent>
				</Card>
			)}

			{data.least_compatible && data.least_compatible.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle>Worst Teammates</CardTitle>
						<CardDescription>Heroes with lowest win rate together</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="space-y-2">
							{data.least_compatible.slice(0, 5).map((teammate) => (
								<div
									key={teammate.id}
									className="relative flex items-center gap-3 rounded-lg border bg-card/50 p-3 transition-colors hover:bg-accent/30"
								>
									<div className="relative h-12 w-12 shrink-0">
										<Img
											src={resolveImageSrc(teammate.image)}
											alt={tidyLabel(teammate.name)}
											sizes="256px"
											className="absolute inset-0 h-full w-full object-cover"
										/>
									</div>
									<div className="flex-1">
										<div>
											<HeroName name={teammate.name} rank={rank} />
										</div>
										<div className="flex gap-2 text-xs">
											<StatLabel
												abbr="WR"
												full="Win Rate"
												value={`${(teammate.win_rate * 100).toFixed(1)}%`}
											/>
											<StatLabel
												abbr="PR"
												full="Pick Rate"
												value={`${(teammate.pick_rate * 100).toFixed(1)}%`}
											/>
										</div>
									</div>
									<div className="text-right">
										<div className="text-sm font-semibold text-red-500">
											{(teammate.increase_win_rate * 100).toFixed(1)}%
										</div>
									</div>
								</div>
							))}
						</div>
					</CardContent>
				</Card>
			)}

			{data.best_counter && data.best_counter.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle>Countered By</CardTitle>
						<CardDescription>Heroes that counter this hero effectively</CardDescription>
					</CardHeader>
					<CardContent>
						<div className="space-y-2">
							{data.best_counter.slice(0, 5).map((counter) => (
								<div
									key={counter.id}
									className="relative flex items-center gap-3 rounded-lg border bg-card/50 p-3 transition-colors hover:bg-accent/30"
								>
									<div className="relative h-12 w-12 shrink-0">
										<Img
											src={resolveImageSrc(counter.image)}
											alt={tidyLabel(counter.name)}
											sizes="256px"
											className="absolute inset-0 h-full w-full object-cover"
										/>
									</div>
									<div className="flex-1">
										<div>
											<HeroName name={counter.name} rank={rank} />
										</div>
										<div className="flex gap-2 text-xs">
											<StatLabel
												abbr="WR"
												full="Win Rate"
												value={`${(counter.win_rate * 100).toFixed(1)}%`}
											/>
											<StatLabel
												abbr="PR"
												full="Pick Rate"
												value={`${(counter.pick_rate * 100).toFixed(1)}%`}
											/>
										</div>
									</div>
									<div className="text-right">
										<div className="text-sm font-semibold text-red-500">
											{(counter.increase_win_rate * 100).toFixed(1)}%
										</div>
									</div>
								</div>
							))}
						</div>
					</CardContent>
				</Card>
			)}
		</div>
	);
};
