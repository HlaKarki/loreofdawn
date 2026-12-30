import type { ConsolidatedHeroOptional, MlHeroCounters } from "@repo/database";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { NoRankStats } from "@/components/no-rank-stats";
import { UpdatedAtLabel } from "@/components/updated-at-label";
import { CounterPicker } from "@/features/counters/picker";
import type { PickableHero } from "@/features/counters/pick-link";
import { MAX_ENEMIES, parsePicks } from "@/features/counters/picks";
import { suggest } from "@/features/counters/suggest";
import { SuggestionList } from "@/features/counters/suggestion-list";
import { useIsPhone } from "@/features/counters/use-is-phone";
import { RankSelector, rankSchema } from "@/features/stats/rank-selector";
import { isRarelyPicked } from "@/features/tier-list/tierize";
import { resolveImageSrc } from "@/lib/images";
import { makeUrl } from "@/lib/utils.api";

const title = "Mobile Legends Counter Picker | Lore of Dawn";
const description =
	"Pick up to 5 enemy heroes in Mobile Legends and see which heroes counter them, with the win rate numbers for each matchup.";
const url = "https://loreofdawn.com/counters";

// The API keeps its own copy this long, so a pick made mid draft never waits on a refetch.
const STALE_TIME_MS = 30 * 60_000;

const getJson = async <T,>(path: string) => {
	const response = await fetch(makeUrl(path));
	if (!response.ok) {
		throw new Error(`Failed to load the counters: ${response.status} ${response.statusText}`);
	}
	return (await response.json()) as T;
};

const toPickable = ({ profile, meta }: ConsolidatedHeroOptional): PickableHero => ({
	id: profile.id,
	name: profile.name,
	urlName: profile.url_name,
	image: resolveImageSrc(profile.images.head, profile.images.head_big),
	rare: isRarelyPicked(meta.pick_rate, meta.ban_rate),
});

export const Route = createFileRoute("/counters")({
	// The server 307s to whatever validateSearch returns, so keep every param as it came.
	validateSearch: z.looseObject({
		rank: z.unknown().optional(),
		enemies: z.unknown().optional(),
	}),
	loaderDeps: ({ search }) => ({ rank: rankSchema.parse(search.rank) }),
	staleTime: STALE_TIME_MS,
	loader: async ({ deps: { rank } }) => {
		const [matchups, table] = await Promise.all([
			getJson<MlHeroCounters[]>(`/v1/heroes/matchups?rank=${rank}`),
			getJson<ConsolidatedHeroOptional[]>(`/v1/heroes/table?rank=${rank}`),
		]);

		return {
			rank,
			matchups,
			updatedAt: matchups.length ? Math.max(...matchups.map((row) => row.updatedAt)) : undefined,
			// Full profiles would put every hero's skills and tale into the HTML.
			heroes: table.map(toPickable).sort((a, b) => a.name.localeCompare(b.name, "en-US")),
		};
	},
	head: () => ({
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:url", content: url },
			{ name: "twitter:title", content: title },
			{ name: "twitter:description", content: description },
		],
		links: [{ rel: "canonical", href: url }],
	}),
	component: CountersPage,
});

function CountersPage() {
	const { rank, matchups, updatedAt, heroes } = Route.useLoaderData();
	const picks = parsePicks(heroes, Route.useSearch().enemies);
	const isPhone = useIsPhone();
	// A sync writes the matchups before the hero rates, so either one can be missing for a while.
	const hasStats = matchups.length > 0 && heroes.length > 0;

	const heroById = new Map(heroes.map((hero) => [hero.id, hero]));
	const suggestions = suggest(
		matchups,
		picks.map((hero) => hero.id),
	).flatMap((suggestion) => {
		const hero = heroById.get(suggestion.id);
		return hero ? [{ ...suggestion, hero }] : [];
	});

	const results = (
		<div className="min-w-0">
			{picks.length === 0 ? (
				<p className="text-sm">Pick up to {MAX_ENEMIES} enemy heroes to see who counters them.</p>
			) : (
				<>
					<p className="mb-2 text-xs text-muted-foreground">
						Plus means the hero beats that enemy, minus means it loses. The data holds only 5
						counters per hero.
					</p>
					{suggestions.length > 0 ? (
						<SuggestionList suggestions={suggestions} enemies={picks} rank={rank} />
					) : (
						<p className="py-8 text-sm">No hero comes out ahead against these picks.</p>
					)}
				</>
			)}
		</div>
	);

	return (
		<div className="mx-auto w-full max-w-6xl px-4 max-sm:-mt-5 max-sm:min-h-[calc(100svh-5rem)] sm:px-6">
			<h1 className="text-xl font-bold tracking-tight sm:text-3xl">
				Mobile Legends Counter Picker
			</h1>

			<div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<RankSelector />
				{hasStats && updatedAt && <UpdatedAtLabel date={updatedAt} prefix="Updated" />}
			</div>

			{hasStats ? (
				<div className="mt-3 flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-8">
					{/* The picker shows last on a phone. It never moves in the tree, so it keeps its state. */}
					{isPhone && results}
					<CounterPicker heroes={heroes} picks={picks} />
					{!isPhone && results}
				</div>
			) : (
				<NoRankStats rank={rank} className="py-8" />
			)}
		</div>
	);
}
