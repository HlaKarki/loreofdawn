import type { RankId } from "@repo/utils";
import { Await, createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { NoRankStats } from "@/components/no-rank-stats";
import { UpdatedAtLabel } from "@/components/updated-at-label";
import { DataTable } from "@/features/stats/data-table";
import { RankSelector, rankSchema } from "@/features/stats/rank-selector";
import { toStatsTableHero, type StatsTableHero } from "@/features/stats/stats-table-hero";
import { TableSkeleton } from "@/features/stats/table-skeleton";
import { makeUrl } from "@/lib/utils.api";

const title = "Statistics - Hero Win Rates, Pick Rates & Ban Rates | Lore of Dawn";
const description =
	"Complete Mobile Legends hero statistics table with live win rates, pick rates, and ban rates. Compare all heroes and find the best performers for your rank.";
const socialTitle = "MLBB Hero Statistics | Lore of Dawn";
const socialDescription =
	"Complete Mobile Legends hero statistics with live win rates, pick rates, and ban rates.";
const ogImage = "https://loreofdawn.com/og-image.png";

const fetchTableData = (rank: string) =>
	fetch(makeUrl(`/v1/heroes/table?rank=${rank}`))
		.then((r) => r.json() as Promise<Parameters<typeof toStatsTableHero>[0][]>)
		.then((rows) => rows.map(toStatsTableHero));

// The server 307s to whatever validateSearch returns, so default rank in loaderDeps instead.
export const Route = createFileRoute("/stats")({
	validateSearch: z.object({
		rank: z.unknown().optional(),
	}),
	loaderDeps: ({ search }) => ({ rank: rankSchema.parse(search.rank) }),
	loader: ({ deps: { rank } }) => ({ tableData: fetchTableData(rank) }),
	head: () => ({
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: socialTitle },
			{ property: "og:description", content: socialDescription },
			{ property: "og:image", content: ogImage },
			{ property: "og:image:width", content: "1200" },
			{ property: "og:image:height", content: "630" },
			{ property: "og:image:alt", content: "Lore of Dawn Statistics" },
			{ name: "twitter:card", content: "summary_large_image" },
			{ name: "twitter:title", content: socialTitle },
			{ name: "twitter:description", content: socialDescription },
			{ name: "twitter:image", content: ogImage },
			{ property: "og:url", content: "https://loreofdawn.com/stats" },
		],
		links: [{ rel: "canonical", href: "https://loreofdawn.com/stats" }],
	}),
	component: StatsPage,
});

function StatsContent({ rank, tableData }: { rank: RankId; tableData: StatsTableHero[] }) {
	return (
		<>
			<header className="flex flex-col gap-4">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Hero Statistics</h1>
						<p className="mt-1 text-muted-foreground">
							Win, pick, and ban rates for every hero at your rank
						</p>
					</div>
					<div className="flex items-center gap-3">
						{tableData[0] && <UpdatedAtLabel date={tableData[0].meta.updatedAt} prefix="Updated" />}
						<RankSelector />
					</div>
				</div>
			</header>

			{tableData.length === 0 ? (
				<NoRankStats rank={rank} />
			) : (
				<DataTable data={tableData} rank={rank} />
			)}
		</>
	);
}

function StatsPage() {
	const rank = rankSchema.parse(Route.useSearch().rank);
	const { tableData } = Route.useLoaderData();

	return (
		<div className="mx-auto flex w-full max-w-screen flex-col gap-6 overflow-x-hidden px-4 pb-16 pt-8 sm:max-w-7xl sm:gap-8 sm:px-6 lg:px-8">
			<Await promise={tableData} fallback={<TableSkeleton />}>
				{(data) => <StatsContent rank={rank} tableData={data} />}
			</Await>
		</div>
	);
}
