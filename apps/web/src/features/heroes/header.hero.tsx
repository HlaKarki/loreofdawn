import type { MlHeroProfile, MlMetaSummary } from "@repo/database";
import type { RankId } from "@repo/utils";
import { Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { Img } from "@/components/img";
import { NoRankStats } from "@/components/no-rank-stats";
import { Button } from "@/components/ui/button";
import { formatPercentage } from "@/features/stats/table-styles";
import { RARE_LABEL, type Tier } from "@/features/tier-list/tierize";
import { resolveImageSrc } from "@/lib/images";
import { cn, tidyLabel } from "@/lib/utils";
import { HeroRankSelector } from "./rank-selector.hero";

const named = (items: { title: string; icon?: string }[]) =>
	items.filter((item) => tidyLabel(item.title).trim());

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<div>
			<dt className="text-xs text-muted-foreground">{label}</dt>
			<dd className="mt-0.5 text-xl font-bold tabular-nums sm:text-2xl">{children}</dd>
		</div>
	);
}

export const HeroHeader = ({
	data,
	metadata,
	tier,
	loreSlug,
	rank,
}: {
	data: MlHeroProfile;
	metadata: MlMetaSummary | null;
	tier: { tier: Tier; rare: boolean } | null;
	loreSlug: string | null;
	rank: RankId;
}) => {
	const name = tidyLabel(data.name);
	const portrait = resolveImageSrc(data.images.head_big, data.images.painting, data.images.head);

	return (
		<header className="space-y-4">
			<div className="flex gap-4">
				<Img
					src={portrait}
					alt={name}
					width={128}
					height={128}
					className="size-24 shrink-0 rounded-lg bg-muted object-cover sm:size-32"
					priority
				/>
				<div className="min-w-0">
					<h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{name}</h1>
					<p className="text-sm text-muted-foreground">{data.tagline}</p>
					<ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium">
						{[...named(data.roles), ...named(data.lanes)].map((item) => (
							<li key={item.title} className="flex items-center gap-1">
								<Img src={item.icon || "/placeholder.svg"} alt="" width={14} height={14} />
								{tidyLabel(item.title)}
							</li>
						))}
						{data.difficulty && <li>Difficulty {data.difficulty}/100</li>}
					</ul>
				</div>
			</div>

			<HeroRankSelector rank={rank} />

			{metadata ? (
				<dl className="grid max-w-xl grid-cols-4 gap-2 border-y py-3">
					<Stat label="Tier">
						{tier ? (
							<Link
								to="/tier-list"
								search={{ rank }}
								className="inline-flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand"
							>
								<span
									className={cn(
										"grid size-8 place-items-center rounded-md text-lg",
										tier.tier === "S" ? "bg-brand text-brand-foreground" : "bg-secondary",
									)}
								>
									{tier.tier}
								</span>
								<span className="sr-only">tier list</span>
							</Link>
						) : (
							<span className="text-sm font-normal text-muted-foreground">no data</span>
						)}
						{tier?.rare && (
							<span className="block text-[0.6875rem] font-normal text-muted-foreground">
								{RARE_LABEL}
							</span>
						)}
					</Stat>
					<Stat label="Win Rate">{formatPercentage(metadata.win_rate ?? 0)}</Stat>
					<Stat label="Pick Rate">{formatPercentage(metadata.pick_rate ?? 0)}</Stat>
					<Stat label="Ban Rate">{formatPercentage(metadata.ban_rate ?? 0)}</Stat>
				</dl>
			) : (
				<NoRankStats rank={rank} className="border-y py-3" />
			)}

			<div className="flex flex-wrap gap-2">
				<Button asChild className="h-10 bg-brand text-brand-foreground hover:bg-brand/90">
					<Link to="/counters" search={{ enemies: data.url_name, rank }}>
						Counters
					</Link>
				</Button>
				{loreSlug && (
					<Button asChild variant="ghost" className="h-10 gap-2">
						<Link to="/lores/$hero" params={{ hero: loreSlug }}>
							<BookOpen aria-hidden="true" className="size-4" />
							Read {name}'s lore
						</Link>
					</Button>
				)}
			</div>
		</header>
	);
};
