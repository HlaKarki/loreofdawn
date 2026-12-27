import { Hono } from "hono";
import { HeroService } from "@/services/heroes.service";
import { buildCacheKey, cacheKvLayer } from "@/middleware/cache";
import type { Env } from "@/types";
import { createDb } from "@/db";
import { heroRolesEnum } from "@repo/database";
import { requireSyncToken } from "@/middleware/syncToken";
import { foldName } from "@/services/ml-sync/ml-transform";
import { RANK_LABEL } from "@/services/ml-sync/run";

const cv = "v1.0.1";

const HERO_LIST_KEY = "heroes:list:all";
const RANKS = Object.values(RANK_LABEL);
export const heroKey = (name: string, rank: string) =>
	buildCacheKey`hero:${foldName(name)}:${rank}`;
export const heroAssetsKey = (name: string) => buildCacheKey`hero-assets:${foldName(name)}`;
export const heroMetaKey = (name: string, rank: string) =>
	buildCacheKey`${cv}:heroes:meta:${foldName(name)}:${rank}`;

export const heroesRouter = new Hono<Env>();

heroesRouter.get("/", async (c) => {
	const queryParams = c.req.query();
	const {
		name,
		limit,
		sort,
		["filter.roles"]: rolesParam,
		["filter.min_ban_rate"]: minBanRate,
		["filter.min_win_rate"]: minWinRate,
		["filter.min_pick_rate"]: minPickRate,
		["filter.max_ban_rate"]: maxBanRate,
		["filter.max_win_rate"]: maxWinRate,
		["filter.max_pick_rate"]: maxPickRate,
		rank,
		include,
	} = queryParams;

	const roles = rolesParam ? (rolesParam.split(",") as heroRolesEnum[]) : undefined;
	const limitNum = limit ? parseInt(limit, 10) : 10;
	const includeFields = include ? include.split(",") : [];

	const shaKey = await cacheKvLayer.shaCacheKey("heroes:query:v1", undefined, queryParams);
	const db = createDb(c.env.HYPERDRIVE.connectionString);

	return cacheKvLayer.respond(c, shaKey, async () => {
		const heroService = new HeroService(db);
		return heroService.queryHeroes({
			name,
			roles,
			limit: limitNum,
			sort,
			rank: rank?.toLowerCase() ?? "overall",
			include: includeFields,
			minBanRate: minBanRate ? parseFloat(minBanRate) : undefined,
			minWinRate: minWinRate ? parseFloat(minWinRate) : undefined,
			minPickRate: minPickRate ? parseFloat(minPickRate) : undefined,
			maxBanRate: maxBanRate ? parseFloat(maxBanRate) : undefined,
			maxWinRate: maxWinRate ? parseFloat(maxWinRate) : undefined,
			maxPickRate: maxPickRate ? parseFloat(maxPickRate) : undefined,
		});
	});
});

heroesRouter.get("/list", async (c) => {
	const db = createDb(c.env.HYPERDRIVE.connectionString);
	return cacheKvLayer.respond(c, HERO_LIST_KEY, async () => {
		const heroService = new HeroService(db);
		return heroService.getHeroList();
	});
});

heroesRouter.get("/meta", async (c) => {
	const query = c.req.query("name");
	const name = query && foldName(query);
	const rank = c.req.query("rank")?.trim().toLowerCase() || "overall";

	if (!name) {
		return c.json({ error: "name is required" }, 400);
	}

	const cacheKey = heroMetaKey(name, rank);
	const db = createDb(c.env.HYPERDRIVE.connectionString);

	const data = await cacheKvLayer.tryFetch(
		c,
		cacheKey,
		async () => {
			const heroService = new HeroService(db);
			return await heroService.getMetaProfile(name, rank);
		},
		{ ttlSeconds: 60 * 15 },
	);

	return c.json(data);
});

heroesRouter.get("/assets/:name", async (c) => {
	const name = foldName(c.req.param("name"));
	const cacheKey = heroAssetsKey(name);
	const db = createDb(c.env.HYPERDRIVE.connectionString);

	return cacheKvLayer.respond(c, cacheKey, async () => {
		const heroService = new HeroService(db);
		return heroService.getHeroAssets(name);
	});
});

heroesRouter.get("/:name/:rank", async (c) => {
	const name = foldName(c.req.param("name"));
	const rank = c.req.param("rank").toLowerCase();
	const cacheKey = heroKey(name, rank);

	const db = createDb(c.env.HYPERDRIVE.connectionString);

	return cacheKvLayer.respond(c, cacheKey, async () => {
		const heroService = new HeroService(db);
		return await heroService.getHeroProfile(name, rank);
	});
});

heroesRouter.get("/stats_by_role", async (c) => {
	const resolvedRank = c.req.query("rank")?.toLowerCase() ?? "overall";
	const cacheKey = buildCacheKey`heroes:stats_by_role:${resolvedRank}`;
	const db = createDb(c.env.HYPERDRIVE.connectionString);

	const payload = await cacheKvLayer.tryFetch(c, cacheKey, async () => {
		const heroService = new HeroService(db);
		return await heroService.getStatsByRoles(resolvedRank);
	});

	return c.json(payload);
});

heroesRouter.get("/quadrant_data", async (c) => {
	const rank = c.req.query("rank")?.toLowerCase();

	const db = createDb(c.env.HYPERDRIVE.connectionString);
	const heroService = new HeroService(db);
	const payload = await heroService.getQuadrantData(rank);

	return c.json(payload);
});

heroesRouter.delete("/:name", requireSyncToken, async (c) => {
	const name = foldName(c.req.param("name"));

	if (!name) {
		return c.json({ error: "Hero name is required" }, 400);
	}

	const db = createDb(c.env.HYPERDRIVE.connectionString);

	if (name === "all") {
		const heroService = new HeroService(db);
		const heroes = await heroService.getHeroList();

		for (const hero of heroes) {
			console.log(`deleting cache for ${hero.display_name}`);

			for (const rank of RANKS) {
				await cacheKvLayer.delete(heroKey(hero.display_name, rank), c);
			}

			await cacheKvLayer.delete(heroAssetsKey(hero.display_name), c);
		}

		await cacheKvLayer.delete(HERO_LIST_KEY, c);
	} else {
		for (const rank of RANKS) {
			await cacheKvLayer.delete(heroKey(name, rank), c);
		}

		await cacheKvLayer.delete(heroAssetsKey(name), c);
	}

	return c.json({ success: true, message: `Cache deleted for ${name}` });
});

heroesRouter.get("/table", async (c) => {
	const rank = c.req.query("rank")?.trim().toLowerCase() || "overall";
	const cacheKey = buildCacheKey`${cv}:heroes:table:${rank}`;

	const db = createDb(c.env.HYPERDRIVE.connectionString);
	const payload = await cacheKvLayer.tryFetch(
		c,
		cacheKey,
		async () => {
			const heroService = new HeroService(db);
			return await heroService.getTableData(rank);
		},
		{ ttlSeconds: 60 * 30 },
	);

	return c.json(payload);
});
