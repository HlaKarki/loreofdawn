import {
	heroesListTable,
	heroGraphDataTable,
	heroMatchupTable,
	heroMetaDataTable,
	heroProfileTable,
} from "@repo/database";
import { RANKS, type RankId } from "@repo/utils";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { answerGap, toAnswer, type Answer } from "./ml-answer";
import { MlApiClient, type MlRecords } from "./ml-api.client";
import { MlSyncRepo, type Removal } from "./ml-sync.repo";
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

	const fail = (name: string, error: unknown) => {
		const message = describeError(error);
		stages.push({ name, rows: 0, error: message });
		console.error(`[ml-sync] ${name} failed: ${message}`);
	};

	const stage = async (name: string, work: () => Promise<number>) => {
		try {
			const rows = await work();
			stages.push({ name, rows });
			console.log(`[ml-sync] ${name}: ${rows} rows`);
			return true;
		} catch (error) {
			fail(name, error);
			return false;
		}
	};

	// Resolves to whether the table is now free of stale rows.
	const prune = async (name: string, work: () => Promise<Removal>) => {
		try {
			const { removed, kept, recent } = await work();
			if (kept) {
				stages.push({ name, rows: 0, kept });
				console.warn(`[ml-sync] ${name} kept stale rows: ${kept}`);
				return false;
			}
			if (removed || recent) {
				const held = recent ? `${recent} stale rows were refreshed in the last 7 days` : undefined;
				stages.push({ name, rows: removed, ...(held && { kept: held }) });
				console.log(`[ml-sync] ${name}: removed ${removed} rows${held ? `, ${held}` : ""}`);
			}
			return true;
		} catch (error) {
			fail(name, error);
			return false;
		}
	};

	// Resolves to what the game sent, or to nothing when the fetch or the write failed.
	const sync = async <Raw, Row extends { id: number; rank?: string }>(
		name: string,
		fetchRecords: () => Promise<MlRecords<Raw>>,
		normalize: (records: Raw[]) => Row[],
		write: (rows: Row[]) => Promise<number>,
		rank?: RankId,
	) => {
		let answer: Answer | undefined;
		await stage(name, async () => {
			const response = await fetchRecords();
			const rows = normalize(response.records);
			const written = await write(rows);
			answer = toAnswer(rows, response, rank);
			return written;
		});
		return answer;
	};

	const finish = (): MlSyncSummary => ({
		startedAt: startedAt.toISOString(),
		durationMs: Date.now() - startedAt.getTime(),
		ok: stages.every((s) => !s.error),
		stages,
	});

	let heroMap: HeroMap = new Map();
	const list = await sync(
		"heroList",
		() => api.listHeroes(),
		normalizeHeroList,
		async (rows) => {
			await repo.upsertHeroList(rows);
			heroMap = await repo.loadHeroMap();
			return rows.length;
		},
	);
	if (!list) return finish();

	const listTrusted = await prune("prune:heroList", async () => {
		const gap = answerGap(list, new Set());
		return gap ? { removed: 0, kept: gap } : repo.removeHeroes(heroesListTable, list.ids);
	});
	// A list that fails its own guards cannot prove any hero is gone, so nothing else is deleted.
	const roster = listTrusted ? list.ids : undefined;

	const pruneHeroes = async (
		name: string,
		table: Parameters<MlSyncRepo["removeHeroes"]>[0],
		answers: (Answer | undefined)[],
		rank?: RankId,
	) => {
		const complete = answers.filter((answer) => answer !== undefined);
		// A failed fetch already has its own line in the summary.
		if (!roster || complete.length < answers.length) return false;
		return prune(name, async () => {
			const gap = complete.map((answer) => answerGap(answer, roster)).find(Boolean);
			if (gap) return { removed: 0, kept: gap };
			const keep = new Set(complete.flatMap((answer) => [...answer.ids]));
			return repo.removeHeroes(table, keep, rank);
		});
	};

	const profiles = await sync(
		"profiles",
		() => api.fetchAllHeroRecords(),
		(records) => normalizeHeroProfiles(records, heroMap),
		(rows) => repo.upsertHeroProfiles(rows),
	);
	await pruneHeroes("prune:profiles", heroProfileTable, [profiles]);

	const clean = { matchups: true, metas: true, graphs: true };

	for (const { id, bigrank } of RANKS) {
		const sides: (Answer | undefined)[] = [];
		for (const counter of [true, false]) {
			sides.push(
				await sync(
					`matchups:${id}:${counter ? "counter" : "compat"}`,
					() => api.fetchMatchupRecords({ rank: bigrank, counter }),
					(records) => normalizeMatchupSummaries(records, counter, heroMap),
					(rows) => repo.upsertMatchups(rows, counter),
					id,
				),
			);
		}
		// Both sides write the same rows, so this needs both of them.
		if (!(await pruneHeroes(`prune:matchups:${id}`, heroMatchupTable, sides, id))) {
			clean.matchups = false;
		}
	}

	for (const { id, bigrank } of RANKS) {
		const metas = await sync(
			`metas:${id}`,
			() => api.fetchMetaRecords({ rank: bigrank, counter: true }),
			(records) => normalizeMetaSummaries(records, heroMap),
			(rows) => repo.upsertMetas(rows),
			id,
		);
		if (!(await pruneHeroes(`prune:metas:${id}`, heroMetaDataTable, [metas], id))) {
			clean.metas = false;
		}
	}

	for (const { id, bigrank } of RANKS) {
		const graphs = await sync(
			`graphs:${id}`,
			() => api.fetchGraphRecords({ rank: bigrank, counter: true }),
			(records) => normalizeGraphData(records, heroMap),
			(rows) => repo.upsertGraphs(rows),
			id,
		);
		if (!(await pruneHeroes(`prune:graphs:${id}`, heroGraphDataTable, [graphs], id))) {
			clean.graphs = false;
		}
	}

	const ranked = [
		["matchups", heroMatchupTable],
		["metas", heroMetaDataTable],
		["graphs", heroGraphDataTable],
	] as const;
	// A rank that left the list is never fetched, so this waits for every listed rank to check out.
	for (const [name, table] of ranked) {
		if (clean[name]) await prune(`prune:${name}:unlisted`, () => repo.removeUnlistedRanks(table));
	}

	return finish();
}
