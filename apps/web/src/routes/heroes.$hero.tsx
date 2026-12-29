import { createFileRoute, notFound } from "@tanstack/react-router";
import { z } from "zod";
import type { ConsolidatedHero } from "@repo/database";
import { DEFAULT_RANK } from "@repo/utils";
import { BreadcrumbJsonLd } from "@/components/json-ld";
import { fetchRates } from "@/features/heroes/fetch-rates";
import { HeroGraph } from "@/features/heroes/graph.hero";
import { HeroHeader } from "@/features/heroes/header.hero";
import Loading from "@/features/heroes/loading";
import { HeroMatchup } from "@/features/heroes/matchup.hero";
import { HeroRelationship } from "@/features/heroes/relationship.hero";
import { HeroSkills } from "@/features/heroes/skills.hero";
import { HeroTale } from "@/features/heroes/tale.hero";
import { tierOf } from "@/features/heroes/tier";
import { fetchLoreNames } from "@/features/lores/lore-names";
import { loreSlugFor } from "@/features/lores/related-links";
import { rankSchemaFor } from "@/features/stats/rank-selector";
import { tidyLabel } from "@/lib/utils";
import { makeUrl } from "@/lib/utils.api";

const rankSchema = rankSchemaFor(DEFAULT_RANK);

// The server 307s to whatever validateSearch returns, so default rank in loaderDeps instead.
export const Route = createFileRoute("/heroes/$hero")({
	validateSearch: z.object({
		rank: z.unknown().optional(),
	}),
	loaderDeps: ({ search }) => ({ rank: rankSchema.parse(search.rank) }),
	loader: async ({ params, deps }) => {
		const hero_name = params.hero.trim().toLowerCase();
		const [response, loreNames, rates] = await Promise.all([
			fetch(makeUrl(`/v1/heroes/${hero_name}/${deps.rank}`)),
			fetchLoreNames(),
			fetchRates(deps.rank),
		]);

		if (!response.ok) throw notFound();

		const data = (await response.json()) as ConsolidatedHero;
		return {
			hero_name,
			loreSlug: loreSlugFor(loreNames, data.profile.url_name),
			tier: tierOf(rates, data.profile.url_name),
			...data,
		};
	},
	head: ({ loaderData }) => {
		if (!loaderData) return { meta: [{ title: "Hero not found | Lore of Dawn" }] };

		const { profile, meta } = loaderData;
		const displayName = tidyLabel(profile.name);
		const roles = profile.roles.map((r) => tidyLabel(r.title)).join(", ");
		const winRate = meta?.win_rate ? `${(meta.win_rate * 100).toFixed(1)}% WR` : "";
		const heroImage = profile.images.painting || profile.images.head_big;

		const description = `${displayName} is a ${roles} hero in Mobile Legends. ${winRate ? `Current win rate: ${winRate}.` : ""} View stats, abilities, matchups, and lore.`;

		return {
			meta: [
				{ title: `${displayName} - Stats, Abilities & Matchups | Lore of Dawn` },
				{ name: "description", content: description },
				{
					name: "keywords",
					content: [
						displayName,
						"MLBB",
						"Mobile Legends",
						roles,
						"hero guide",
						"stats",
						"matchups",
					].join(","),
				},
				{ property: "og:title", content: `${displayName} | Lore of Dawn` },
				{ property: "og:description", content: description },
				{
					property: "og:url",
					content: `https://loreofdawn.com/heroes/${profile.url_name}`,
				},
				...(heroImage
					? [
							{ property: "og:image", content: heroImage },
							{ property: "og:image:width", content: "800" },
							{ property: "og:image:height", content: "800" },
							{ property: "og:image:alt", content: displayName },
						]
					: []),
				{ name: "twitter:card", content: "summary_large_image" },
				{ name: "twitter:title", content: `${displayName} | Lore of Dawn` },
				{ name: "twitter:description", content: description },
				...(heroImage ? [{ name: "twitter:image", content: heroImage }] : []),
			],
			links: [{ rel: "canonical", href: `https://loreofdawn.com/heroes/${profile.url_name}` }],
		};
	},
	pendingComponent: Loading,
	component: HeroPage,
});

function HeroPage() {
	const { profile, matchups, meta, graph, loreSlug, tier } = Route.useLoaderData();
	const { rank } = Route.useLoaderDeps();
	const displayName = tidyLabel(profile.name);

	return (
		<>
			<BreadcrumbJsonLd
				items={[
					{ name: "Home", url: "https://loreofdawn.com" },
					{ name: "Heroes", url: "https://loreofdawn.com/heroes" },
					{ name: displayName, url: `https://loreofdawn.com/heroes/${profile.url_name}` },
				]}
			/>
			<div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
				<HeroHeader data={profile} metadata={meta} tier={tier} loreSlug={loreSlug} rank={rank} />
				<div className="mt-8 space-y-10">
					{matchups && <HeroMatchup data={matchups} name={displayName} rank={rank} />}
					<HeroSkills data={profile} />
					<HeroRelationship data={profile} rank={rank} />
					{graph?.points?.length ? <HeroGraph data={graph} /> : null}
					<HeroTale data={profile} />
				</div>
			</div>
		</>
	);
}
