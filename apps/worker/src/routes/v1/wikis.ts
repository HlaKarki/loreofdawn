import { Hono } from "hono";
import { WikiService } from "@/services/wikis.service";
import { buildCacheKey, cacheKvLayer } from "@/middleware/cache";
import type { Env } from "@/types";
import { foldName } from "@/services/name-match";

export const loreKey = (name: string) => buildCacheKey`wiki:${foldName(name)}`;

export const wikisRouter = new Hono<Env>();

wikisRouter.get("/", async (c) => {
	const cacheKey = "wikis:all";

	return cacheKvLayer.respond(
		c,
		cacheKey,
		async () => {
			const wikiService = new WikiService(c.env);
			return await wikiService.getAllWikis();
		},
		{
			ttlSeconds: 60 * 60 * 6,
		},
	);
});

wikisRouter.get("/names", async (c) => {
	return cacheKvLayer.respond(
		c,
		"wikis:names",
		async () => {
			const wikiService = new WikiService(c.env);
			return await wikiService.getWikiNames();
		},
		{
			ttlSeconds: 60 * 60 * 6,
		},
	);
});

wikisRouter.get("/:name", async (c) => {
	const name = foldName(c.req.param("name"));

	if (!name) {
		return c.json({ error: "Hero name is required" }, 400);
	}

	const cacheKey = loreKey(name);

	return cacheKvLayer.respond(
		c,
		cacheKey,
		async () => {
			const wikiService = new WikiService(c.env);
			return await wikiService.getHeroWiki(name);
		},
		{
			ttlSeconds: 60 * 60 * 24,
		},
	);
});
