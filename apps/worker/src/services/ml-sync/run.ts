import { RANKS } from "@repo/utils";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { MlApiClient } from "./ml-api.client";
import { MlSyncRepo } from "./ml-sync.repo";
import {
	normalizeGraphData,
	normalizeHeroList,
	normalizeHeroProfiles,
	normalizeMatchupSummaries,
	normalizeMetaSummaries,
	type HeroMap,
} from "./ml-transform";
import type { MlSyncEnv, MlSyncStage, MlSyncSummary } from "./types";

function describeError(error: unknown): string {
	if (!(error instanceof Error)) return String(error);
	const cause = error.cause instanceof Error ? error.cause.message : undefined;
	const head = error.message.split("\n")[0].slice(0, 200);
	return cause ? `${head}, cause: ${cause}` : head;
}

export async function runMlSync(db: PostgresJsDatabase, env: MlSyncEnv): Promise<MlSyncSummary> {
	const startedAt = new Date();
	const api = new MlApiClient(env);
	const repo = new MlSyncRepo(db);
	const stages: MlSyncStage[] = [];

	const stage = async (name: string, work: () => Promise<number>) => {
		try {
			const rows = await work();
			stages.push({ name, rows });
			console.log(`[ml-sync] ${name}: ${rows} rows`);
			return true;
		} catch (error) {
			const message = describeError(error);
			stages.push({ name, rows: 0, error: message });
			console.error(`[ml-sync] ${name} failed: ${message}`);
			return false;
		}
	};

	let heroMap: HeroMap = new Map();
	const listOk = await stage("heroList", async () => {
		const rows = normalizeHeroList(await api.listHeroes());
		await repo.upsertHeroList(rows);
		heroMap = await repo.loadHeroMap();
		return rows.length;
	});

	if (listOk) {
		await stage("profiles", async () =>
			repo.upsertHeroProfiles(normalizeHeroProfiles(await api.fetchAllHeroRecords(), heroMap)),
		);

		for (const { id, bigrank } of RANKS) {
			for (const counter of [true, false]) {
				await stage(`matchups:${id}:${counter ? "counter" : "compat"}`, async () =>
					repo.upsertMatchups(
						normalizeMatchupSummaries(
							await api.fetchMatchupRecords({ rank: bigrank, counter }),
							counter,
							heroMap,
						),
						counter,
					),
				);
			}
		}

		for (const { id, bigrank } of RANKS) {
			await stage(`metas:${id}`, async () =>
				repo.upsertMetas(
					normalizeMetaSummaries(
						await api.fetchMetaRecords({ rank: bigrank, counter: true }),
						heroMap,
					),
				),
			);
		}

		for (const { id, bigrank } of RANKS) {
			await stage(`graphs:${id}`, async () =>
				repo.upsertGraphs(
					normalizeGraphData(
						await api.fetchGraphRecords({ rank: bigrank, counter: true }),
						heroMap,
					),
				),
			);
		}
	}

	return {
		startedAt: startedAt.toISOString(),
		durationMs: Date.now() - startedAt.getTime(),
		ok: stages.every((s) => !s.error),
		stages,
	};
}
