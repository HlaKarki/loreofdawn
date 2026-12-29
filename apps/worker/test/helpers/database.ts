import {
	heroesListTable,
	heroGraphDataTable,
	heroMatchupTable,
	heroMetaDataTable,
	heroProfileTable,
	wikisTable,
} from "@repo/database";
import { RANK_IDS, type RankId } from "@repo/utils";
import type { Logger } from "drizzle-orm/logger";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { resolveTestDatabaseUrl } from "./database-url";
import {
	graphRow,
	HEROES,
	listRow,
	LORES,
	matchupRow,
	metaRow,
	profileRow,
	type SeedHero,
} from "./seed";

export const databaseUrl = resolveTestDatabaseUrl(process.env.TEST_DATABASE_URL);

export async function withDatabase<T>(
	work: (db: PostgresJsDatabase) => Promise<T>,
	logger?: Logger,
) {
	const client = postgres(databaseUrl, { max: 1, onnotice: () => {} });
	try {
		return await work(drizzle(client, { logger }));
	} finally {
		await client.end();
	}
}

export async function snapshotDatabase() {
	return withDatabase(async (db) => {
		const tables = await db.execute<{ tablename: string }>(
			"SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
		);
		const snapshot: Record<string, string[]> = {};
		for (const { tablename } of tables) {
			const rows = await db.execute<{ row: string }>(
				`SELECT to_jsonb(t)::text AS row FROM "${tablename}" AS t ORDER BY 1`,
			);
			snapshot[tablename] = rows.map(({ row }) => row);
		}
		return snapshot;
	});
}

export async function resetDatabase() {
	await withDatabase(async (db) => {
		await db.execute(`
			DO $$
			DECLARE tables text;
			BEGIN
				SELECT string_agg(format('%I', tablename), ', ') INTO tables
				FROM pg_tables WHERE schemaname = 'public';
				EXECUTE 'TRUNCATE ' || tables || ' RESTART IDENTITY CASCADE';
			END $$;
		`);

		const perRank = <Row>(build: (hero: SeedHero, rank: RankId) => Row) =>
			HEROES.flatMap((hero) => RANK_IDS.map((rank) => build(hero, rank)));

		await db.insert(heroesListTable).values(HEROES.map(listRow));
		await db.insert(heroProfileTable).values(HEROES.map(profileRow));
		await db.insert(heroMetaDataTable).values(perRank(metaRow));
		await db.insert(heroMatchupTable).values(perRank(matchupRow));
		await db.insert(heroGraphDataTable).values(perRank(graphRow));
		await db.insert(wikisTable).values(LORES);
	});
}
