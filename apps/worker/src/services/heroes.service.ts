import {
	heroProfileTable,
	heroMatchupTable,
	heroMetaDataTable,
	heroGraphDataTable,
	heroesListTable,
	HeroAssets,
	heroRolesEnum,
	StatsByRolesType,
	MlMetaSummary,
	MlHeroCounters,
	MlMatchupSubHeroSummary,
} from "@repo/database";
import { DEFAULT_RANK, isRankId } from "@repo/utils";
import { and, eq, ilike, or, sql, desc, asc } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { containsText, matchesName } from "@/services/name-match";

const toCounterEntries = (heroes: MlMatchupSubHeroSummary[] | null) =>
	(heroes ?? []).map(({ id, increase_win_rate }) => ({ id, increase_win_rate }));

export class HeroService {
	private db: PostgresJsDatabase;

	constructor(db: PostgresJsDatabase) {
		this.db = db;
	}

	async getHeroList() {
		const heroes = await this.db.select().from(heroesListTable).orderBy(asc(heroesListTable.id));

		if (!heroes) {
			throw new Error("Could not fetch data list from the database");
		}

		return heroes;
	}

	async queryHeroes(params: {
		name?: string;
		roles?: heroRolesEnum[];
		limit?: number;
		sort?: string;
		rank?: string;
		include?: string[];
		minBanRate?: number;
		minWinRate?: number;
		minPickRate?: number;
		maxBanRate?: number;
		maxWinRate?: number;
		maxPickRate?: number;
	}) {
		const {
			name,
			roles,
			limit = 10,
			sort,
			rank = DEFAULT_RANK,
			include = [],
			minBanRate,
			minWinRate,
			minPickRate,
			maxBanRate,
			maxWinRate,
			maxPickRate,
		} = params;

		const includeMatchups = include.includes("matchups");
		const includeGraph = include.includes("graph");

		// Heroes without stats have no meta row, so the INNER JOIN leaves them out.
		let query = this.db
			.select()
			.from(heroProfileTable)
			.innerJoin(
				heroMetaDataTable,
				and(ilike(heroProfileTable.name, heroMetaDataTable.name), eq(heroMetaDataTable.rank, rank)),
			)
			.leftJoin(
				heroMatchupTable,
				and(ilike(heroProfileTable.name, heroMatchupTable.name), eq(heroMatchupTable.rank, rank)),
			)
			.leftJoin(
				heroGraphDataTable,
				and(
					ilike(heroProfileTable.name, heroGraphDataTable.name),
					eq(heroGraphDataTable.rank, rank),
				),
			)
			.$dynamic();

		const conditions = [];

		if (name) {
			const pattern = containsText(name);
			conditions.push(
				or(ilike(heroProfileTable.name, pattern), ilike(heroProfileTable.url_name, pattern)),
			);
		}

		if (roles && roles.length > 0) {
			const roleConditions = roles.map(
				(role) =>
					sql`EXISTS (
						SELECT 1 FROM jsonb_array_elements(${heroProfileTable.roles}) AS r
						WHERE LOWER(r->>'title') = ${role.toLowerCase()}
					)`,
			);
			conditions.push(sql`(${sql.join(roleConditions, sql` OR `)})`);
		}

		if (minBanRate !== undefined) {
			conditions.push(sql`${heroMetaDataTable.ban_rate} >= ${minBanRate}`);
		}

		if (minWinRate !== undefined) {
			conditions.push(sql`${heroMetaDataTable.win_rate} >= ${minWinRate}`);
		}

		if (minPickRate !== undefined) {
			conditions.push(sql`${heroMetaDataTable.pick_rate} >= ${minPickRate}`);
		}

		if (maxBanRate !== undefined) {
			conditions.push(sql`${heroMetaDataTable.ban_rate} <= ${maxBanRate}`);
		}

		if (maxWinRate !== undefined) {
			conditions.push(sql`${heroMetaDataTable.win_rate} <= ${maxWinRate}`);
		}

		if (maxPickRate !== undefined) {
			conditions.push(sql`${heroMetaDataTable.pick_rate} <= ${maxPickRate}`);
		}

		if (conditions.length > 0) {
			query = query.where(and(...conditions));
		}

		if (sort) {
			const orderClauses = sort.split(",").map((field) => {
				const isDesc = field.startsWith("-");
				const fieldName = isDesc ? field.slice(1) : field;

				const sortMap: Record<string, any> = {
					win_rate: heroMetaDataTable.win_rate,
					pick_rate: heroMetaDataTable.pick_rate,
					ban_rate: heroMetaDataTable.ban_rate,
					name: heroProfileTable.name,
				};

				const column = sortMap[fieldName] ?? heroProfileTable.name;
				return isDesc ? desc(column) : asc(column);
			});

			query = query.orderBy(...orderClauses, asc(heroProfileTable.id));
		} else {
			query = query.orderBy(asc(heroProfileTable.name), asc(heroProfileTable.id));
		}

		const results = await query.limit(Math.min(limit, 500));

		return results.map((row) => {
			const profile = row.hero_profiles;
			const meta = row.hero_metas;

			return {
				profile,
				meta,
				...(includeMatchups && row.hero_matchups && { matchups: row.hero_matchups }),
				...(includeGraph && row.hero_graphs && { graph: row.hero_graphs }),
			};
		});
	}

	async getHeroListForAi(): Promise<string> {
		const heroes = await this.db
			.select({
				name: heroProfileTable.name,
				roles: heroProfileTable.roles,
				lanes: heroProfileTable.lanes,
				speciality: heroProfileTable.speciality,
			})
			.from(heroProfileTable);

		const formatted = heroes.map((hero) => {
			const roles = (hero.roles as any[])?.map((r) => r.title?.toLowerCase()).filter(Boolean) || [];
			const lanes = (hero.lanes as any[])?.map((l) => l.title?.toLowerCase()).filter(Boolean) || [];
			const specs = (hero.speciality as string[])?.filter(Boolean) || [];

			const parts = [
				roles.length > 0 ? roles.join("/") : null,
				lanes.length > 0 ? lanes.join("/") : null,
				specs.length > 0 ? specs.join("/") : null,
			].filter(Boolean);

			return `${hero.name} (${parts.join(", ")})`;
		});

		return formatted.join(", ");
	}

	// A listed rank can have no rows until the next sync, so only an unknown hero or rank is a 404.
	async getHeroProfile(name: string, rank: string) {
		const result = await this.db
			.select()
			.from(heroProfileTable)
			.leftJoin(
				heroMetaDataTable,
				and(ilike(heroProfileTable.name, heroMetaDataTable.name), eq(heroMetaDataTable.rank, rank)),
			)
			.leftJoin(
				heroMatchupTable,
				and(ilike(heroProfileTable.name, heroMatchupTable.name), eq(heroMatchupTable.rank, rank)),
			)
			.leftJoin(
				heroGraphDataTable,
				and(
					ilike(heroProfileTable.name, heroGraphDataTable.name),
					eq(heroGraphDataTable.rank, rank),
				),
			)
			.where(matchesName(heroProfileTable.url_name, name))
			.limit(1);

		if (!result[0] || !isRankId(rank)) {
			throw new HTTPException(404, { message: "Hero not found" });
		}

		return {
			profile: result[0].hero_profiles,
			matchups: result[0].hero_matchups,
			meta: result[0].hero_metas,
			graph: result[0].hero_graphs,
		};
	}

	async getStatsByRoles(rank: string = DEFAULT_RANK): Promise<{ data: StatsByRolesType[] }> {
		// A hero's first role is its main one, so each hero counts once.
		const role = sql<string>`roles->0->>'title'`;

		const stats: StatsByRolesType[] = await this.db
			.select({
				rank: sql<string>`${rank}`,
				role,
				averageWinRate: sql<number>`AVG(win_rate)`,
				averageBanRate: sql<number>`AVG(ban_rate)`,
				averagePickRate: sql<number>`AVG(pick_rate)`,
				heroCount: sql<number>`COUNT(*)`,
			})
			.from(heroProfileTable)
			.innerJoin(
				heroMetaDataTable,
				and(ilike(heroProfileTable.name, heroMetaDataTable.name), eq(heroMetaDataTable.rank, rank)),
			)
			.groupBy(role)
			.orderBy(asc(role));

		return {
			data: stats,
		};
	}

	async getHeroAssets(name: string): Promise<{
		images: HeroAssets;
		lanes: { icon: string; title: string }[];
		roles: { icon: string; title: string }[];
	}> {
		const [assets] = await this.db
			.select({
				images: heroProfileTable.images,
				lanes: heroProfileTable.lanes,
				roles: heroProfileTable.roles,
			})
			.from(heroProfileTable)
			.where(matchesName(heroProfileTable.url_name, name))
			.limit(1);

		if (!assets) {
			throw new HTTPException(404, { message: "Hero not found" });
		}

		return assets;
	}

	async getQuadrantData(rank: string = DEFAULT_RANK) {
		return await this.db
			.select({
				name: heroProfileTable.name,
				roles: heroProfileTable.roles,
				images: heroProfileTable.images,
				winRate: heroMetaDataTable.win_rate,
				pickRate: heroMetaDataTable.pick_rate,
				banRate: heroMetaDataTable.ban_rate,
			})
			.from(heroProfileTable)
			.innerJoin(
				heroMetaDataTable,
				and(ilike(heroProfileTable.name, heroMetaDataTable.name), eq(heroMetaDataTable.rank, rank)),
			)
			.orderBy(asc(heroProfileTable.id));
	}

	async getMetaProfile(name: string, rank: string): Promise<MlMetaSummary[]> {
		switch (name) {
			case "all":
				return await this.db
					.select()
					.from(heroMetaDataTable)
					.where(eq(heroMetaDataTable.rank, rank))
					.orderBy(asc(heroMetaDataTable.id), asc(heroMetaDataTable.rank));
			default:
				return await this.db
					.select()
					.from(heroMetaDataTable)
					.where(
						and(matchesName(heroMetaDataTable.url_name, name), eq(heroMetaDataTable.rank, rank)),
					);
		}
	}

	async getMatchups(rank: string): Promise<MlHeroCounters[]> {
		if (!isRankId(rank)) {
			throw new HTTPException(404, { message: "Rank not found" });
		}

		const rows = await this.db
			.select({
				id: heroMatchupTable.id,
				name: heroMatchupTable.name,
				updatedAt: heroMatchupTable.updatedAt,
				best_counter: heroMatchupTable.best_counter,
				worst_counter: heroMatchupTable.worst_counter,
			})
			.from(heroMatchupTable)
			.where(eq(heroMatchupTable.rank, rank))
			.orderBy(asc(heroMatchupTable.id));

		return rows.map((row) => ({
			...row,
			best_counter: toCounterEntries(row.best_counter),
			worst_counter: toCounterEntries(row.worst_counter),
		}));
	}

	async getTableData(rank: string = DEFAULT_RANK) {
		return await this.db
			.select({
				profile: heroProfileTable,
				meta: heroMetaDataTable,
			})
			.from(heroProfileTable)
			.innerJoin(
				heroMetaDataTable,
				and(ilike(heroProfileTable.name, heroMetaDataTable.name), eq(heroMetaDataTable.rank, rank)),
			)
			.orderBy(asc(heroProfileTable.id), asc(heroMetaDataTable.rank));
	}
}
