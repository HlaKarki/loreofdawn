import type { ConsolidatedHeroOptional, QuadrantDataType, StatsByRolesType } from "@repo/database";
import type { RankId } from "@repo/utils";
import { Await, Link, createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { z } from "zod";
import { NoRankStats } from "@/components/no-rank-stats";
import { QuadrantChart } from "@/features/meta/quadrantChart";
import { StatsByRoles } from "@/features/meta/statsByRoles";
import { TopThree } from "@/features/meta/topThree";
import { RankSelector, rankSchema } from "@/features/stats/rank-selector";
import { makeUrl } from "@/lib/utils.api";

type StatsByRolesResponse = {
	rank: string;
	lastUpdated: number;
	data: StatsByRolesType[];
};

const topThreeQuery = (rank: string) =>
	`/v1/heroes?limit=3&sort=-ban_rate,-win_rate,-pick_rate&include=meta&rank=${rank}`;
const hiddenGemQuery = (rank: string) =>
	`/v1/heroes?limit=3&sort=-win_rate,pick_rate&filter.min_ban_rate=0.01&filter.max_ban_rate=0.08&filter.max_pick_rate=0.05&filter.min_win_rate=0.52&include=meta&rank=${rank}`;
const quadrantQuery = (rank: string) => `/v1/heroes/quadrant_data?rank=${rank}`;
const statsByRoleQuery = (rank: string) => `/v1/heroes/stats_by_role?rank=${rank}`;

const title = "Meta Report | Lore of Dawn";
const description =
	"Stay ahead of the MLBB meta with live tier lists, ban rates, win rates, and competitive hero picks. See which heroes dominate each rank.";
const socialTitle = "MLBB Meta Report | Lore of Dawn";
const socialDescription =
	"Stay ahead of the MLBB meta with live tier lists, ban rates, win rates, and competitive hero picks.";
const ogImage = "https://loreofdawn.com/og-image.png";

const fetchMeta = (rank: string) =>
	Promise.all([
		fetch(makeUrl(topThreeQuery(rank))).then(
			(r) => r.json() as Promise<ConsolidatedHeroOptional[]>,
		),
		fetch(makeUrl(statsByRoleQuery(rank))).then((r) => r.json() as Promise<StatsByRolesResponse>),
		fetch(makeUrl(hiddenGemQuery(rank))).then(
			(r) => r.json() as Promise<ConsolidatedHeroOptional[]>,
		),
		fetch(makeUrl(quadrantQuery(rank))).then((r) => r.json() as Promise<QuadrantDataType[]>),
	]);

// The server 307s to whatever validateSearch returns, so default rank in loaderDeps instead.
export const Route = createFileRoute("/meta")({
	validateSearch: z.object({
		rank: z.unknown().optional(),
	}),
	loaderDeps: ({ search }) => ({ rank: rankSchema.parse(search.rank) }),
	loader: ({ deps: { rank } }) => ({ meta: fetchMeta(rank) }),
	head: () => ({
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: socialTitle },
			{ property: "og:description", content: socialDescription },
			{ property: "og:image", content: ogImage },
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{ property: "og:image:alt", content: "Lore of Dawn Meta Report" },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:title", content: socialTitle },
			{ name: "twitter:description", content: socialDescription },
			{ name: "twitter:image", content: ogImage },
			{ property: "og:url", content: "https://loreofdawn.com/meta" },
		],
		links: [{ rel: "canonical", href: "https://loreofdawn.com/meta" }],
	}),
	component: MetaPage,
});

function MetaContent({
	rank,
	data,
}: {
	rank: RankId;
	data: Awaited<ReturnType<typeof fetchMeta>>;
}) {
	const [metaPicks, roleStats, hiddenGems, quadrantData] = data;

	return (
		<>
			<header className="mb-8 flex flex-col gap-5 border-b border-border/60 pb-6 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
						Ranked play
					</p>
					<h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Meta Report</h1>
					<p className="mt-2 max-w-2xl text-muted-foreground">
						Top picks, hidden strengths, and role performance at your rank
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-3">
					<RankSelector />
					<Link
						to="/tier-list"
						search={{ rank }}
						className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-card px-3 text-sm font-medium transition-colors hover:bg-accent"
					>
						Tier list
						<ArrowUpRight className="h-4 w-4" />
					</Link>
				</div>
			</header>

			{metaPicks.length === 0 ? (
				<NoRankStats rank={rank} />
			) : (
				<div className="space-y-10">
					<TopThree
						data={metaPicks}
						title="Meta Picks"
						rank={rank}
						description="The most contested heroes at this rank"
					/>
					<TopThree
						data={hiddenGems}
						title="Hidden Gems"
						rank={rank}
						description="Less picked heroes with strong win rates"
					/>
					<StatsByRoles data={roleStats.data} lastUpdated={roleStats.lastUpdated} />
					<QuadrantChart data={quadrantData} rank={rank} />
				</div>
			)}
		</>
	);
}

function MetaLoadingSkeleton() {
	return (
		<div className="space-y-8">
			<div className="h-20 w-full animate-pulse rounded-lg bg-muted" />
			<div className="h-64 w-full animate-pulse rounded-lg bg-muted" />
		</div>
	);
}

function MetaPage() {
	const rank = rankSchema.parse(Route.useSearch().rank);
	const { meta } = Route.useLoaderData();

	return (
		<div className="container mx-auto max-w-6xl px-4 py-6 sm:py-8">
			<Await promise={meta} fallback={<MetaLoadingSkeleton />}>
				{(data) => <MetaContent rank={rank} data={data} />}
			</Await>
		</div>
	);
}
