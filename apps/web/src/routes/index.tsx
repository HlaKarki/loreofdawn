import { createFileRoute, Link } from "@tanstack/react-router";
import type { ConsolidatedHeroOptional } from "@repo/database";
import { HeroOfTheDay } from "@/features/landing/hero-of-the-day";
import { HeroSearch } from "@/features/landing/heroSearch";
import { TopMeta } from "@/features/landing/top-meta";
import { fetchLoreNames } from "@/features/lores/lore-names";
import { loreSlugFor } from "@/features/lores/related-links";
import { ALL_HEROES_LIMIT, makeUrl } from "@/lib/utils.api";

const heroOfTheDayQuery = `/v1/heroes?limit=${ALL_HEROES_LIMIT}&include=meta`;

const pickHeroOfTheDay = (heroes: ConsolidatedHeroOptional[]) => {
	if (!heroes.length) return null;
	const daysSinceEpoch = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
	return heroes[daysSinceEpoch % heroes.length];
};

export const Route = createFileRoute("/")({
	loader: async () => {
		const [allHeroes, loreNames] = await Promise.all([
			fetch(makeUrl(heroOfTheDayQuery)).then(
				(r) => r.json() as Promise<ConsolidatedHeroOptional[]>,
			),
			fetchLoreNames(),
		]);
		const heroOfTheDay = pickHeroOfTheDay(allHeroes);

		return {
			heroCount: allHeroes.length,
			heroOfTheDay,
			loreSlug: heroOfTheDay && loreSlugFor(loreNames, heroOfTheDay.profile.url_name),
		};
	},
	head: () => ({
		meta: [{ property: "og:url", content: "https://loreofdawn.com" }],
		links: [{ rel: "canonical", href: "https://loreofdawn.com" }],
	}),
	component: Home,
});

const ACTION =
	"rounded-lg border p-3 outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const TEXT_LINK = "underline underline-offset-4 hover:text-foreground";

function Home() {
	const { heroCount, heroOfTheDay, loreSlug } = Route.useLoaderData();

	return (
		<div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
			<h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
				Mobile Legends stats and lore
			</h1>
			<p className="mt-1 text-sm text-muted-foreground">
				Win, pick and ban rates, matchups and{" "}
				<Link to="/lores" className={TEXT_LINK}>
					lore
				</Link>{" "}
				for{" "}
				<Link to="/heroes" className={TEXT_LINK}>
					all {heroCount} heroes
				</Link>
				.
			</p>

			<div className="mt-4 max-w-xl">
				<HeroSearch />

				<div className="mt-2 grid grid-cols-2 gap-2">
					<Link
						to="/counters"
						className={`${ACTION} border-brand bg-brand text-brand-foreground hover:bg-brand/90`}
					>
						<span className="block font-semibold">Counter picker</span>
						<span className="block text-xs">Pick the enemies and see who beats them.</span>
					</Link>
					<Link
						to="/tier-list"
						className={`${ACTION} border-brand/40 bg-brand/10 hover:bg-brand/20`}
					>
						<span className="block font-semibold">Tier list</span>
						<span className="block text-xs text-muted-foreground">
							See how strong your heroes are.
						</span>
					</Link>
				</div>
			</div>

			<div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
				<TopMeta />
				<HeroOfTheDay hero={heroOfTheDay} loreSlug={loreSlug} />
			</div>
		</div>
	);
}
