import {
	heroesListTable,
	heroGraphDataTable,
	heroMatchupTable,
	heroMetaDataTable,
	heroProfileTable,
} from "@repo/database";
import { DEFAULT_RANK, RANK_IDS, RANKS, rankByBigrank, type RankId } from "@repo/utils";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb } from "../src/db";
import { runMlSync } from "../src/services/ml-sync/run";
import { createApi, ML_URL_PREFIX } from "./helpers/api";
import { resetDatabase, withDatabase } from "./helpers/database";
import { network } from "./helpers/network";
import { graphRow, type HeroSeed, listRow, matchupRow, metaRow, profileRow } from "./helpers/seed";

// Big enough that a guard can fail to hold while the 5% limit still lets the delete through.
const LISTED = Array.from({ length: 60 }, (_, index) => index + 1);
const GONE = [901, 902];
const STORED = [...LISTED, ...GONE];
const [, OTHER_RANK, THIRD_RANK] = RANK_IDS;

const RANKED = {
	matchups: heroMatchupTable,
	metas: heroMetaDataTable,
	graphs: heroGraphDataTable,
};
type RankedName = keyof typeof RANKED;
const ENDPOINTS = { matchups: "matchup", metas: "meta", graphs: "graph" } as const;

const hero = (id: number): HeroSeed => ({
	id,
	name: `Hero ${id}`,
	urlName: `hero_${id}`,
	roles: ["mage"],
	rates: [1, 2, 50],
});

const bigrankOf = (id: RankId) => RANKS.find((rank) => rank.id === id)!.bigrank;

type Call = {
	endpoint: "list" | "profiles" | "matchup" | "meta" | "graph";
	rank?: RankId;
	counter?: boolean;
};
type Reply = {
	ids?: number[];
	total?: number | null;
	code?: number;
	status?: number;
	bigrank?: number;
};

function record({ endpoint }: Call, id: number, bigrank: string) {
	const { name } = hero(id);
	const named = { data: { name } };
	const rates = { app_rate: 0.1, ban_rate: 0.1, win_rate: 0.5 };
	switch (endpoint) {
		case "list":
			return { data: { hero: { data: { heroid: id, name } } } };
		case "profiles":
			return { createdAt: 1, updatedAt: 1, data: { head: "h", hero_id: id, hero: named } };
		case "matchup":
			return {
				_updatedAt: 1,
				data: { bigrank, main_heroid: id, main_hero: named, sub_hero: [], sub_hero_last: [] },
			};
		case "meta":
			return {
				_updatedAt: 1,
				data: {
					bigrank,
					main_heroid: id,
					main_hero: named,
					main_hero_appearance_rate: 0.1,
					main_hero_ban_rate: 0.1,
					main_hero_win_rate: 0.5,
				},
			};
		case "graph":
			return {
				_updatedAt: 1,
				data: { bigrank, main_heroid: id, win_rate: [{ date: "2026-02-01", ...rates }] },
			};
	}
}

// The game answers every call in full unless `change` says otherwise.
type Change = (call: Call) => Reply | undefined | Promise<Reply | undefined>;

function game(change: Change = () => undefined) {
	network.use(async (request) => {
		if (!request.url.startsWith(ML_URL_PREFIX)) return null;
		const type = request.url.slice(ML_URL_PREFIX.length);
		const { fields, filters = [] } = (await request.json()) as {
			fields?: string[];
			filters?: { field: string; value: number }[];
		};
		const filter = (field: string) => filters.find((entry) => entry.field === field)?.value;
		const call: Call = {
			endpoint:
				type === "hero" ? (fields ? "list" : "profiles") : (type as "matchup" | "meta" | "graph"),
			rank: rankByBigrank(filter("bigrank") ?? 0)?.id,
			counter: filter("match_type") === 0,
		};
		const reply = (await change(call)) ?? {};
		const ids = reply.ids ?? LISTED;
		const bigrank = String(reply.bigrank ?? filter("bigrank"));
		return Response.json(
			{
				code: reply.code ?? 0,
				message: "",
				data: {
					records: ids.map((id) => record(call, id, bigrank)),
					total: "total" in reply ? reply.total : ids.length,
				},
			},
			{ status: reply.status ?? 200 },
		);
	});
}

async function sync() {
	const { env } = createApi();
	return runMlSync(createDb(env.HYPERDRIVE.connectionString), env);
}

const idsIn = (name: RankedName, rank: string) =>
	withDatabase(async (db) => {
		const table = RANKED[name];
		const rows = await db.select({ id: table.id }).from(table).where(eq(table.rank, rank));
		return rows.map((row) => row.id).sort((a, b) => a - b);
	});

const rosterIds = (table: typeof heroesListTable | typeof heroProfileTable) =>
	withDatabase(async (db) => {
		const rows = await db.select({ id: table.id }).from(table);
		return rows.map((row) => row.id).sort((a, b) => a - b);
	});

async function insertStats(name: RankedName, ids: number[], rank: string) {
	const build = { matchups: matchupRow, metas: metaRow, graphs: graphRow }[name];
	await withDatabase((db) =>
		db
			.insert(RANKED[name])
			.values(ids.map((id) => ({ ...build(hero(id), DEFAULT_RANK), rank })) as never),
	);
}

async function everyStoredId() {
	const ids: number[][] = [await rosterIds(heroesListTable), await rosterIds(heroProfileTable)];
	for (const name of Object.keys(RANKED) as RankedName[]) {
		for (const rank of RANK_IDS) ids.push(await idsIn(name, rank));
	}
	return ids;
}

beforeEach(async () => {
	vi.spyOn(console, "log").mockImplementation(() => {});
	vi.spyOn(console, "warn").mockImplementation(() => {});
	vi.spyOn(console, "error").mockImplementation(() => {});
	await withDatabase(async (db) => {
		await db.execute(
			sql`TRUNCATE heroes_list, hero_profiles, hero_matchups, hero_metas, hero_graphs`,
		);
		await db.insert(heroesListTable).values(STORED.map((id) => listRow(hero(id))));
		await db.insert(heroProfileTable).values(STORED.map((id) => profileRow(hero(id))));
	});
	for (const name of Object.keys(RANKED) as RankedName[]) {
		for (const rank of RANK_IDS) await insertStats(name, STORED, rank);
	}
});

afterAll(async () => {
	vi.restoreAllMocks();
	await resetDatabase();
});

describe("stale rows", () => {
	it("are deleted from every table once the game stops returning the hero", async () => {
		game();

		const { ok, stages } = await sync();

		expect(ok).toBe(true);
		for (const ids of await everyStoredId()) expect(ids).toEqual(LISTED);
		expect(stages.filter((stage) => stage.name.startsWith("prune:"))).toEqual(
			[
				"heroList",
				"profiles",
				...Object.keys(RANKED).flatMap((name) => RANK_IDS.map((rank) => `${name}:${rank}`)),
			].map((name) => ({ name: `prune:${name}`, rows: GONE.length })),
		);
	});

	it("are kept for a hero the game still returns after it left the hero list", async () => {
		const listed = LISTED.slice(0, -1);
		game(({ endpoint }) => (endpoint === "list" ? { ids: listed } : undefined));

		await sync();

		expect(await rosterIds(heroesListTable)).toEqual(listed);
		expect(await rosterIds(heroProfileTable)).toEqual(LISTED);
		expect(await idsIn("graphs", DEFAULT_RANK)).toEqual(LISTED);
	});
});

const PARTIAL = LISTED.slice(0, -1);
const GAPS: { when: string; reply: Reply; kept: string }[] = [
	{ when: "is empty", reply: { ids: [] }, kept: "the game sent no records" },
	{ when: "has no total", reply: { total: undefined }, kept: "the game sent no total" },
	{ when: "has a null total", reply: { total: null }, kept: "the game sent no total" },
	{
		when: "is one page of more",
		reply: { total: LISTED.length + 1 },
		kept: "only 60 of 61 records are usable",
	},
	{
		when: "lacks a listed hero",
		reply: { ids: PARTIAL },
		kept: "the answer lacks 1 listed heroes",
	},
	{
		when: "is for another rank",
		reply: { bigrank: bigrankOf(THIRD_RANK) },
		kept: "only 0 of 60 records are usable",
	},
	{
		when: "carries a rank the list lacks",
		reply: { bigrank: 4 },
		kept: "only 0 of 60 records are usable",
	},
];
const FAILURES: { when: string; reply: Reply }[] = [
	{ when: "is an HTTP error", reply: { status: 500 } },
	{ when: "carries an error code", reply: { code: 1 } },
];

describe.each(Object.keys(RANKED) as RankedName[])("the %s of one rank", (name) => {
	const gapped = (reply: Reply) =>
		game(({ endpoint, rank, counter }) => {
			// Matchups need both sides, so breaking the second one alone must be enough.
			if (endpoint !== ENDPOINTS[name] || rank !== OTHER_RANK) return;
			if (endpoint !== "matchup" || !counter) return reply;
		});

	it.each(GAPS)("are all kept when the answer $when", async ({ reply, kept }) => {
		gapped(reply);

		const { stages } = await sync();

		// The sync still upserts what it got, so every old row has to be there afterwards.
		expect(await idsIn(name, OTHER_RANK)).toEqual(STORED);
		expect(stages).toContainEqual({ name: `prune:${name}:${OTHER_RANK}`, rows: 0, kept });
		expect(await idsIn(name, DEFAULT_RANK)).toEqual(LISTED);
	});

	it.each(FAILURES)("are all kept when the answer $when", async ({ reply }) => {
		gapped(reply);

		const { ok, stages } = await sync();

		expect(ok).toBe(false);
		expect(await idsIn(name, OTHER_RANK)).toEqual(STORED);
		expect(stages.map((stage) => stage.name)).not.toContain(`prune:${name}:${OTHER_RANK}`);
		expect(await idsIn(name, DEFAULT_RANK)).toEqual(LISTED);
	});

	it("are all kept when more than 5% of them look stale", async () => {
		const extra = [903, 904];
		await insertStats(name, extra, OTHER_RANK);
		game();

		const { stages } = await sync();

		expect(await idsIn(name, OTHER_RANK)).toEqual([...STORED, ...extra]);
		expect(stages).toContainEqual({
			name: `prune:${name}:${OTHER_RANK}`,
			rows: 0,
			kept: "4 of 64 rows are stale, over the 5% limit",
		});
	});

	it("lose 3 stale rows out of 63, which is under 5%", async () => {
		await insertStats(name, [903], OTHER_RANK);
		game();

		await sync();

		expect(await idsIn(name, OTHER_RANK)).toEqual(LISTED);
	});
});

it("keeps the matchups when only the counter side fails", async () => {
	game(({ endpoint, counter }) =>
		endpoint === "matchup" && counter ? { status: 500 } : undefined,
	);

	await sync();

	expect(await idsIn("matchups", DEFAULT_RANK)).toEqual(STORED);
});

it("keeps every profile when the profile answer lacks a listed hero", async () => {
	game(({ endpoint }) => (endpoint === "profiles" ? { ids: PARTIAL } : undefined));

	await sync();

	expect(await rosterIds(heroProfileTable)).toEqual(STORED);
});

describe("a hero list", () => {
	const list = (reply: Reply) => game(({ endpoint }) => (endpoint === "list" ? reply : undefined));

	it.each([
		{ when: "is empty", reply: { ids: [] }, kept: "the game sent no records" },
		{ when: "has no total", reply: { total: undefined }, kept: "the game sent no total" },
		{ when: "has a null total", reply: { total: null }, kept: "the game sent no total" },
		{
			when: "is one page of more",
			reply: { total: 61 },
			kept: "only 60 of 61 records are usable",
		},
		{
			when: "lost more than 5% of the heroes",
			reply: { ids: LISTED.slice(0, -4) },
			kept: "6 of 62 rows are stale, over the 5% limit",
		},
	])("that $when deletes nothing from any table", async ({ reply, kept }) => {
		list(reply);

		const { stages } = await sync();

		for (const ids of await everyStoredId()) expect(ids).toEqual(STORED);
		expect(stages.filter((stage) => stage.name.startsWith("prune:"))).toEqual([
			{ name: "prune:heroList", rows: 0, kept },
		]);
	});

	it("that fails stops the sync before any delete", async () => {
		list({ status: 500 });

		await sync();

		expect(network.calls).toHaveLength(1);
		for (const ids of await everyStoredId()) expect(ids).toEqual(STORED);
	});
});

const DAY_MS = 24 * 60 * 60 * 1000;
const UNITS = {
	seconds: (ageMs: number) => Math.floor((Date.now() - ageMs) / 1000),
	milliseconds: (ageMs: number) => Date.now() - ageMs,
};
const ALL_TABLES = [heroesListTable, heroProfileTable, ...Object.values(RANKED)];

const restamp = (tables: typeof ALL_TABLES, ids: number[], updatedAt: number) =>
	withDatabase(async (db) => {
		for (const table of tables) {
			await db.update(table).set({ updatedAt }).where(inArray(table.id, ids));
		}
	});

describe("a row a sync refreshed in the last 7 days", () => {
	it("survives a run that started before another run wrote it", async () => {
		const added = 950;
		game(async ({ endpoint }) => {
			// The other run lands while this one still holds an answer from before the hero existed.
			if (endpoint !== "list") return;
			await withDatabase(async (db) => {
				await db.insert(heroesListTable).values({ ...listRow(hero(added)), updatedAt: Date.now() });
				await db.insert(heroProfileTable).values(profileRow(hero(added)));
			});
			for (const name of Object.keys(RANKED) as RankedName[]) {
				for (const rank of RANK_IDS) await insertStats(name, [added], rank);
			}
			return undefined;
		});

		await sync();

		for (const ids of await everyStoredId()) expect(ids).toEqual([...LISTED, added]);
	});

	it("survives a short hero list whose total matches its short page", async () => {
		const short = LISTED.slice(0, -1);
		await restamp([heroesListTable], LISTED, Date.now() - DAY_MS / 8);
		game(() => ({ ids: short }));

		const { stages } = await sync();

		for (const ids of await everyStoredId()) expect(ids).toEqual(LISTED);
		expect(stages).toContainEqual({
			name: "prune:heroList",
			rows: GONE.length,
			kept: "1 stale rows were refreshed in the last 7 days",
		});
	});

	describe.each(Object.keys(UNITS) as (keyof typeof UNITS)[])("stamped in %s", (unit) => {
		it.each([
			{ days: 6, left: STORED },
			{ days: 8, left: LISTED },
		])("is judged at $days days by the hero list", async ({ days, left }) => {
			await restamp([heroesListTable], GONE, UNITS[unit](days * DAY_MS));
			game();

			await sync();

			for (const ids of await everyStoredId()) expect(ids).toEqual(left);
		});

		it.each([
			{ days: 6, left: STORED },
			{ days: 8, left: LISTED },
		])("is judged at $days days by itself once the list has no hero", async ({ days, left }) => {
			await withDatabase((db) =>
				db.delete(heroesListTable).where(inArray(heroesListTable.id, GONE)),
			);
			await restamp(ALL_TABLES.slice(1), GONE, UNITS[unit](days * DAY_MS));
			game();

			await sync();

			const [, ...others] = await everyStoredId();
			for (const ids of others) expect(ids).toEqual(left);
		});
	});

	it("is kept when its rank is not in the list", async () => {
		await insertStats("metas", [1, 2], "retired");
		await withDatabase((db) =>
			db
				.update(heroMetaDataTable)
				.set({ updatedAt: UNITS.seconds(DAY_MS) })
				.where(eq(heroMetaDataTable.rank, "retired")),
		);
		game();

		const { stages } = await sync();

		expect(await idsIn("metas", "retired")).toEqual([1, 2]);
		expect(stages).toContainEqual({
			name: "prune:metas:unlisted",
			rows: 0,
			kept: "2 stale rows were refreshed in the last 7 days",
		});
	});
});

describe("rows of a rank that is not in the list", () => {
	const ranksIn = () =>
		withDatabase(async (db) => {
			const rows = await db
				.selectDistinct({ rank: heroMetaDataTable.rank })
				.from(heroMetaDataTable);
			return rows.map((row) => row.rank).sort();
		});

	it("are deleted when every listed rank checks out", async () => {
		await insertStats("metas", [1, 2], "undefined");
		game();

		const { stages } = await sync();

		expect(await ranksIn()).toEqual([...RANK_IDS].sort());
		expect(stages).toContainEqual({ name: "prune:metas:unlisted", rows: 2 });
	});

	it("are kept when one listed rank has a gap", async () => {
		await insertStats("metas", [1, 2], "undefined");
		game(({ endpoint, rank }) =>
			endpoint === "meta" && rank === OTHER_RANK ? { ids: [] } : undefined,
		);

		await sync();

		expect(await ranksIn()).toContain("undefined");
	});

	it("are kept when they are more than 5% of the table", async () => {
		await insertStats("metas", LISTED.slice(0, 20), "retired");
		game();

		const { stages } = await sync();

		expect(await idsIn("metas", "retired")).toHaveLength(20);
		expect(stages).toContainEqual({
			name: "prune:metas:unlisted",
			rows: 0,
			kept: "20 of 380 rows are stale, over the 5% limit",
		});
	});

	it("are never written by the sync", async () => {
		game(({ endpoint }) => (endpoint === "meta" ? { bigrank: 4 } : undefined));

		await sync();

		expect(await ranksIn()).toEqual([...RANK_IDS].sort());
	});
});
