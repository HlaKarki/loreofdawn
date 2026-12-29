import {
	heroesListTable,
	heroGraphDataTable,
	heroMatchupTable,
	heroMetaDataTable,
	heroProfileTable,
	type MlGraphData,
	type MlHeroList,
	type MlHeroProfile,
	type MlMatchupSummary,
	type MlMetaSummary,
} from "@repo/database";
import { isRankId, type RankId } from "@repo/utils";
import { and, eq, getTableColumns, inArray, sql, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { HeroMap } from "./ml-transform";

const CHUNK_SIZE = 50;
// One run deletes at most this share of a rank's rows, so a bad answer cannot empty a table.
const MAX_STALE_SHARE = 0.05;

export type Removal = { removed: number; kept?: string };

type HeroTable = typeof heroesListTable | typeof heroProfileTable;
type RankedTable = typeof heroMatchupTable | typeof heroMetaDataTable | typeof heroGraphDataTable;

function overLimit(stale: number, rows: number): Removal | undefined {
	if (stale <= rows * MAX_STALE_SHARE) return;
	const limit = `${MAX_STALE_SHARE * 100}%`;
	return { removed: 0, kept: `${stale} of ${rows} rows are stale, over the ${limit} limit` };
}

function excluded<T extends PgTable>(table: T, keys: (keyof T["_"]["columns"] & string)[]) {
	const columns = getTableColumns(table);
	const set: Record<string, SQL> = {};
	for (const key of keys) {
		set[key] = sql`excluded.${sql.identifier(columns[key].name)}`;
	}
	return set;
}

function* chunks<T>(rows: T[]) {
	for (let i = 0; i < rows.length; i += CHUNK_SIZE) yield rows.slice(i, i + CHUNK_SIZE);
}

export class MlSyncRepo {
	constructor(private readonly db: PostgresJsDatabase) {}

	async loadHeroMap(): Promise<HeroMap> {
		const rows = await this.db.select().from(heroesListTable);
		return new Map(rows.map((row) => [row.id, row]));
	}

	async removeHeroes(
		table: HeroTable | RankedTable,
		keep: ReadonlySet<number>,
		rank?: RankId,
	): Promise<Removal> {
		const scope = rank && "rank" in table ? eq(table.rank, rank) : undefined;
		const rows = await this.db.select({ id: table.id }).from(table).where(scope);
		const stale = rows.filter((row) => !keep.has(row.id)).map((row) => row.id);

		const refused = overLimit(stale.length, rows.length);
		if (refused) return refused;
		if (stale.length) await this.db.delete(table).where(and(scope, inArray(table.id, stale)));
		return { removed: stale.length };
	}

	// These ranks are never fetched, so their rows are measured against the whole table.
	async removeUnlistedRanks(table: RankedTable): Promise<Removal> {
		const rows = await this.db.select({ rank: table.rank }).from(table);
		const stale = rows.map((row) => row.rank).filter((rank) => !isRankId(rank));

		const refused = overLimit(stale.length, rows.length);
		if (refused) return refused;
		if (stale.length) await this.db.delete(table).where(inArray(table.rank, [...new Set(stale)]));
		return { removed: stale.length };
	}

	async upsertHeroList(rows: MlHeroList[]) {
		for (const chunk of chunks(rows)) {
			await this.db
				.insert(heroesListTable)
				.values(chunk)
				.onConflictDoUpdate({
					target: heroesListTable.id,
					set: excluded(heroesListTable, ["display_name", "url_name", "updatedAt"]),
				});
		}
		return rows.length;
	}

	async upsertHeroProfiles(rows: MlHeroProfile[]) {
		for (const chunk of chunks(rows)) {
			await this.db
				.insert(heroProfileTable)
				.values(chunk)
				.onConflictDoUpdate({
					target: heroProfileTable.id,
					set: excluded(heroProfileTable, [
						"updatedAt",
						"images",
						"difficulty",
						"skills",
						"lanes",
						"roles",
						"speciality",
						"tagline",
						"tale",
						"relation",
						"source_link",
					]),
				});
		}
		return rows.length;
	}

	async upsertMatchups(rows: MlMatchupSummary[], isCounter: boolean) {
		const sides = isCounter
			? (["best_counter", "worst_counter"] as const)
			: (["most_compatible", "least_compatible"] as const);
		for (const chunk of chunks(rows)) {
			await this.db
				.insert(heroMatchupTable)
				.values(chunk)
				.onConflictDoUpdate({
					target: [heroMatchupTable.id, heroMatchupTable.rank],
					set: excluded(heroMatchupTable, ["updatedAt", ...sides]),
				});
		}
		return rows.length;
	}

	async upsertMetas(rows: MlMetaSummary[]) {
		for (const chunk of chunks(rows)) {
			await this.db
				.insert(heroMetaDataTable)
				.values(chunk)
				.onConflictDoUpdate({
					target: [heroMetaDataTable.id, heroMetaDataTable.rank],
					set: excluded(heroMetaDataTable, ["updatedAt", "pick_rate", "ban_rate", "win_rate"]),
				});
		}
		return rows.length;
	}

	async upsertGraphs(rows: MlGraphData[]) {
		for (const chunk of chunks(rows)) {
			await this.db
				.insert(heroGraphDataTable)
				.values(chunk)
				.onConflictDoUpdate({
					target: [heroGraphDataTable.id, heroGraphDataTable.rank],
					set: excluded(heroGraphDataTable, ["updatedAt", "trend_start", "trend_end", "points"]),
				});
		}
		return rows.length;
	}
}
