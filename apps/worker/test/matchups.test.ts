import { heroMatchupTable, type MlMatchupSubHeroSummary } from "@repo/database";
import { and, eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK, RANK_IDS, type RankId } from "@repo/utils";
import { createApi } from "./helpers/api";
import { resetDatabase, withDatabase } from "./helpers/database";
import { HEROES, heroByUrlName, matchupRow } from "./helpers/seed";

const byId = [...HEROES].sort((a, b) => a.id - b.id);
const edith = heroByUrlName("edith");
const luoYi = heroByUrlName("luo_yi");

const RANK_NOT_FOUND = { status: 404, body: { error: "Rank not found" } };

const entry = (id: number, change: number): MlMatchupSubHeroSummary => ({
	index: 0,
	id,
	name: "Named",
	image: "https://images.test/counter.png",
	pick_rate: 0.01,
	win_rate: 0.5,
	increase_win_rate: change,
	min_win_rate6: 0.5,
	min_win_rate6_8: 0.5,
	min_win_rate8_10: 0.5,
	min_win_rate10_12: 0.5,
	min_win_rate12_14: 0.5,
	min_win_rate14_16: 0.5,
	min_win_rate16_18: 0.5,
	min_win_rate18_20: 0.5,
	min_win_rate20: 0.5,
});

const setCounters = (
	id: number,
	rank: RankId,
	values: Partial<typeof heroMatchupTable.$inferInsert>,
) =>
	withDatabase((db) =>
		db
			.update(heroMatchupTable)
			.set(values)
			.where(and(eq(heroMatchupTable.id, id), eq(heroMatchupTable.rank, rank))),
	);

const emptyRows = (rank: RankId) =>
	byId.map((hero) => ({
		id: hero.id,
		name: hero.name,
		updatedAt: matchupRow(hero, rank).updatedAt,
		best_counter: [],
		worst_counter: [],
	}));

afterEach(resetDatabase);

describe("GET /v1/heroes/matchups", () => {
	it.each(RANK_IDS)("returns every %s row in hero id order", async (rank) => {
		const { get } = createApi();

		expect(await get(`/v1/heroes/matchups?rank=${rank}`)).toEqual({
			status: 200,
			body: emptyRows(rank),
		});
	});

	it("keeps only the hero id and win rate change of each counter", async () => {
		await setCounters(edith.id, BOARD_DEFAULT_RANK, {
			best_counter: [entry(luoYi.id, -0.04)],
			worst_counter: [entry(30, 0.02), entry(94, 0.01)],
			most_compatible: [entry(25, 0.03)],
			least_compatible: [entry(83, -0.03)],
		});
		const { get } = createApi();

		const { body } = await get(`/v1/heroes/matchups?rank=${BOARD_DEFAULT_RANK}`);

		expect((body as { id: number }[]).find((row) => row.id === edith.id)).toStrictEqual({
			id: edith.id,
			name: edith.name,
			updatedAt: matchupRow(edith, BOARD_DEFAULT_RANK).updatedAt,
			best_counter: [{ id: luoYi.id, increase_win_rate: -0.04 }],
			worst_counter: [
				{ id: 30, increase_win_rate: 0.02 },
				{ id: 94, increase_win_rate: 0.01 },
			],
		});
	});

	it("returns an empty list for a counter column that holds nothing", async () => {
		await setCounters(edith.id, DEFAULT_RANK, { best_counter: null, worst_counter: null });
		const { get } = createApi();

		expect(await get(`/v1/heroes/matchups?rank=${DEFAULT_RANK}`)).toEqual({
			status: 200,
			body: emptyRows(DEFAULT_RANK),
		});
	});

	it("reads the rank in any case and defaults to overall", async () => {
		const { get } = createApi();

		expect(
			(await get(`/v1/heroes/matchups?rank=${BOARD_DEFAULT_RANK.toUpperCase()}`)).body,
		).toEqual(emptyRows(BOARD_DEFAULT_RANK));
		expect((await get("/v1/heroes/matchups")).body).toEqual(emptyRows(DEFAULT_RANK));
	});

	it.each(["immortal", "%25", "_lory"])("answers 404 for the unknown rank %s", async (rank) => {
		const { get, kv } = createApi();

		expect(await get(`/v1/heroes/matchups?rank=${rank}`)).toEqual(RANK_NOT_FOUND);
		expect(kv.puts).toEqual([]);
	});

	it("serves each rank from its own cache entry", async () => {
		const { get, kv } = createApi();
		const read = (rank: RankId) => get(`/v1/heroes/matchups?rank=${rank}`);
		await read(BOARD_DEFAULT_RANK);
		await read(DEFAULT_RANK);
		await setCounters(edith.id, BOARD_DEFAULT_RANK, { best_counter: [entry(luoYi.id, -0.04)] });

		expect((await read(BOARD_DEFAULT_RANK)).body).toEqual(emptyRows(BOARD_DEFAULT_RANK));
		expect((await read(DEFAULT_RANK)).body).toEqual(emptyRows(DEFAULT_RANK));
		expect(kv.puts).toHaveLength(2);
	});
});
