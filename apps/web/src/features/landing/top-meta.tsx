import type { ConsolidatedHeroOptional } from "@repo/database";
import { BOARD_DEFAULT_RANK, rankLabel, RANKS, type RankId } from "@repo/utils";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { HeroTile } from "@/components/hero-tile";
import { NoRankStats } from "@/components/no-rank-stats";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { UpdatedAtLabel } from "@/components/updated-at-label";
import { formatPercentage } from "@/features/stats/table-styles";
import { resolveImageSrc } from "@/lib/images";
import { tidyLabel } from "@/lib/utils";
import { ALL_HEROES_LIMIT, makeUrl } from "@/lib/utils.api";

const BOARDS = [
	{ key: "ban_rate", label: "Most banned", unit: "ban rate" },
	{ key: "pick_rate", label: "Most picked", unit: "pick rate" },
	{ key: "win_rate", label: "Highest win rate", unit: "win rate" },
] as const;

const SHOWN = 5;

const ROW = "py-2 sm:grid sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center sm:gap-3";
const TILES = "mt-1 grid min-h-30 grid-cols-5 gap-1 sm:mt-0";
const LINK = "underline underline-offset-4 hover:text-foreground";

export function TopMeta() {
	// The links out carry a rank only once one is picked here, so the saved rank still applies before that.
	const [picked, setPicked] = useState<RankId>();
	const rank = picked ?? BOARD_DEFAULT_RANK;
	// Null means the fetch failed, so an empty list can only mean the rank has no stats.
	const [fetched, setHeroes] = useState<ConsolidatedHeroOptional[] | null>([]);
	const [isLoading, setIsLoading] = useState(true);

	useEffect(() => {
		// A slow answer for the rank picked before must not land under this one.
		let current = true;
		async function fetchHeroes() {
			setIsLoading(true);
			try {
				const response = await fetch(
					makeUrl(`/v1/heroes?limit=${ALL_HEROES_LIMIT}&include=meta&rank=${rank}`),
				);
				const data = response.ok ? ((await response.json()) as ConsolidatedHeroOptional[]) : null;
				if (current) setHeroes(data);
			} catch (error) {
				if (current) setHeroes(null);
				console.error("Failed to fetch heroes:", error);
			} finally {
				if (current) setIsLoading(false);
			}
		}
		fetchHeroes();
		return () => {
			current = false;
		};
	}, [rank]);

	const heroes = fetched ?? [];
	const updatedAt = Math.max(0, ...heroes.map((hero) => hero.meta?.updatedAt ?? 0));
	const linkSearch = picked ? { rank: picked } : {};

	return (
		<section aria-labelledby="top-meta">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h2 id="top-meta" className="text-lg font-semibold">
					Top of the meta
				</h2>
				<Select value={rank} onValueChange={(value) => setPicked(value as RankId)}>
					<SelectTrigger
						aria-label="Rank"
						className="w-[120px] border-amber-500/30 bg-amber-500/5 font-medium"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{RANKS.map((option) => (
							<SelectItem key={option.id} value={option.id}>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<div className="mt-2 divide-y border-y">
				{isLoading ? (
					BOARDS.map(({ key }) => (
						<div key={key} aria-hidden="true" className={ROW}>
							<div className="h-5 w-24 animate-pulse rounded bg-muted" />
							<div className={TILES}>
								{Array.from({ length: SHOWN }, (_, place) => (
									<div
										key={place}
										className="mx-auto size-16 max-w-full animate-pulse rounded-lg bg-muted"
									/>
								))}
							</div>
						</div>
					))
				) : heroes.length ? (
					BOARDS.map(({ key, label, unit }) => (
						<div key={key} className={ROW}>
							<h3 className="text-sm font-medium">{label}</h3>
							<ul aria-label={label} className={TILES}>
								{[...heroes]
									.sort((a, b) => (b.meta?.[key] ?? 0) - (a.meta?.[key] ?? 0))
									.slice(0, SHOWN)
									.map(({ profile, meta }) => (
										<li key={profile.url_name}>
											<HeroTile
												name={tidyLabel(profile.name)}
												urlName={profile.url_name}
												image={resolveImageSrc(profile.images.head, profile.images.head_big)}
												rank={rank}
											>
												<span className="text-sm font-semibold tabular-nums">
													{formatPercentage(meta?.[key] ?? 0)}
													<span className="sr-only"> {unit}</span>
												</span>
											</HeroTile>
										</li>
									))}
							</ul>
						</div>
					))
				) : fetched ? (
					<NoRankStats rank={rank} className="py-8" />
				) : (
					<p className="py-8 text-sm">No meta data available right now.</p>
				)}
			</div>

			<div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted-foreground">
				<p className="flex gap-4">
					<Link to="/tier-list" search={linkSearch} className={LINK}>
						Full {rankLabel(rank)} tier list
					</Link>
					<Link to="/meta" search={linkSearch} className={LINK}>
						Meta report
					</Link>
				</p>
				{updatedAt > 0 && !isLoading && <UpdatedAtLabel date={updatedAt} prefix="Updated" />}
			</div>
		</section>
	);
}
