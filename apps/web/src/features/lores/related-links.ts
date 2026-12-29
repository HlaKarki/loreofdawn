import type { WikiMetadata } from "@repo/database";

export type RelatedTarget = { lore: string } | { hero: string };

// The API folds a requested name this way, so `chang_e` and `chang'e` are one hero.
const foldName = (name: string) =>
	name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_");

type NamedRelationships = Pick<
	WikiMetadata["relationships"],
	"allies" | "rivals" | "family" | "mentors" | "relatedHeroes"
>;

export const linkRelated = (
	relationships: NamedRelationships | undefined,
	loreSlugs: readonly string[],
	heroSlugs: readonly string[],
): Record<string, RelatedTarget> => {
	const lores = new Map(loreSlugs.map((slug) => [foldName(slug), slug]));
	const heroes = new Map(heroSlugs.map((slug) => [foldName(slug), slug]));
	const { allies, rivals, family, mentors, relatedHeroes } = relationships ?? {};
	const targets: Record<string, RelatedTarget> = {};

	for (const name of [allies, rivals, family, mentors, relatedHeroes].flatMap((n) => n ?? [])) {
		const lore = lores.get(foldName(name));
		const hero = heroes.get(foldName(name));
		if (lore) targets[name] = { lore };
		else if (hero) targets[name] = { hero };
	}

	return targets;
};
