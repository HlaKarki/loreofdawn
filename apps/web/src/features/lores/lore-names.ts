import { z } from "zod";
import { makeUrl } from "@/lib/utils.api";

// These lookups only decide what to link, so give up on them before they hold the page back.
const LOOKUP_TIMEOUT_MS = 2000;

// `null` means the answer is unknown, which callers must not read as "there is none".
const fetchNames = async (path: string, schema: z.ZodType<string[]>) => {
	try {
		const response = await fetch(makeUrl(path), {
			signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
		});
		return response.ok ? schema.parse(await response.json()) : null;
	} catch {
		return null;
	}
};

export const fetchLoreNames = () => fetchNames("/v1/wikis/names", z.array(z.string()));

export const fetchHeroNames = () =>
	fetchNames(
		"/v1/heroes/list",
		z
			.array(z.object({ url_name: z.string() }))
			.transform((heroes) => heroes.map((hero) => hero.url_name)),
	);
