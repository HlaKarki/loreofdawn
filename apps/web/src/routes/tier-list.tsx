import type { ConsolidatedHeroOptional } from "@repo/database";
import { Link, createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { NoRankStats } from "@/components/no-rank-stats";
import { UpdatedAtLabel } from "@/components/updated-at-label";
import { RankSelector, rankSchema } from "@/features/stats/rank-selector";
import { FilterChips } from "@/features/tier-list/filter-chips";
import { filterOptions, matchesFilters, selectedFilter } from "@/features/tier-list/filters";
import { TierFormula } from "@/features/tier-list/formula";
import { TierGrid } from "@/features/tier-list/tier-grid";
import { tierize } from "@/features/tier-list/tierize";
import { resolveImageSrc } from "@/lib/images";
import { makeUrl } from "@/lib/utils.api";

const title = "Mobile Legends Tier List | Lore of Dawn";
const description =
	"Mobile Legends tier list by rank, with role and lane filters. Tiers come from win, ban and pick rates, and the page shows the formula.";
const url = "https://loreofdawn.com/tier-list";

const toTierHero = ({ profile, meta }: ConsolidatedHeroOptional) => ({
	name: profile.name,
	urlName: profile.url_name,
	// The page draws every hero, so take the small `head` over the 500px `head_big`.
	image: resolveImageSrc(profile.images.head, profile.images.head_big),
	roles: profile.roles.map((role) => role.title),
	lanes: profile.lanes.map((lane) => lane.title),
	winRate: meta.win_rate,
	banRate: meta.ban_rate,
	pickRate: meta.pick_rate,
});

export const Route = createFileRoute("/tier-list")({
	// The server 307s to whatever validateSearch returns, so keep every param as it came.
	validateSearch: z.looseObject({
		rank: z.unknown().optional(),
		role: z.unknown().optional(),
		lane: z.unknown().optional(),
	}),
	loaderDeps: ({ search }) => ({ rank: rankSchema.parse(search.rank) }),
	loader: async ({ deps: { rank } }) => {
		const response = await fetch(makeUrl(`/v1/heroes/table?rank=${rank}`));

		if (!response.ok) {
			throw new Error(`Failed to load the tier list: ${response.status} ${response.statusText}`);
		}

		const rows = (await response.json()) as ConsolidatedHeroOptional[];

		// Full profiles would put every hero's skills and tale into the HTML.
		return { rank, updatedAt: rows[0]?.meta.updatedAt, entries: tierize(rows.map(toTierHero)) };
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
	component: TierListPage,
});

function TierListPage() {
	const { rank, updatedAt, entries } = Route.useLoaderData();
	const search = Route.useSearch();

	const roles = filterOptions(entries.flatMap(({ hero }) => hero.roles));
	const lanes = filterOptions(entries.flatMap(({ hero }) => hero.lanes));
	const role = selectedFilter(roles, search.role);
	const lane = selectedFilter(lanes, search.lane);
	const shown = entries.filter(({ hero }) => matchesFilters(hero, role, lane));

	return (
		<div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
			<h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Mobile Legends Tier List</h1>

			<div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<RankSelector />
				{updatedAt && <UpdatedAtLabel date={updatedAt} prefix="Updated" />}
			</div>

			{entries.length > 0 && (
				<>
					<div className="mt-3 space-y-2">
						<FilterChips param="role" allLabel="All roles" options={roles} selected={role} />
						<FilterChips param="lane" allLabel="All lanes" options={lanes} selected={lane} />
					</div>

					<p className="mt-3 mb-1 text-xs text-muted-foreground">
						The number under each hero is its win rate.{" "}
						<a href="#formula" className="underline underline-offset-4 hover:text-foreground">
							How tiers work
						</a>
					</p>
				</>
			)}

			{shown.length > 0 ? (
				<TierGrid entries={shown} rank={rank} />
			) : entries.length > 0 ? (
				<p className="py-8 text-sm">
					No hero has both that role and that lane.{" "}
					<Link
						to="/tier-list"
						search={(previous) => ({ ...previous, role: undefined, lane: undefined })}
						replace
						resetScroll={false}
						className="underline underline-offset-4"
					>
						Clear filters
					</Link>
				</p>
			) : (
				<NoRankStats rank={rank} className="py-8" />
			)}

			<TierFormula />
		</div>
	);
}
