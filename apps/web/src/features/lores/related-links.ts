import type { WikiMetadata } from "@repo/database";

export type RelatedTarget = { lore: string } | { hero: string };

// The API folds a requested name this way, so `chang_e` and `chang'e` are one hero.
const foldName = (name: string) =>
	name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_");

const bySpelling = (slugs: readonly string[]) =>
	new Map(slugs.map((slug) => [foldName(slug), slug]));

type NamedRelationships = Pick<
	WikiMetadata["relationships"],
	"allies" | "rivals" | "family" | "mentors" | "relatedHeroes"
>;

// With the lore names unknown, a link is still the better guess, so both of these keep it.
export const loreSlugFor = (loreNames: readonly string[] | null, name: string): string | null =>
	loreNames ? (bySpelling(loreNames).get(foldName(name)) ?? null) : name;

export const linkRelated = (
	relationships: NamedRelationships | undefined,
	loreNames: readonly string[] | null,
	heroNames: readonly string[] | null,
): Record<string, RelatedTarget> => {
	const heroes = bySpelling(heroNames ?? []);
	const { allies, rivals, family, mentors, relatedHeroes } = relationships ?? {};
	const targets: Record<string, RelatedTarget> = {};

	for (const name of [allies, rivals, family, mentors, relatedHeroes].flatMap((n) => n ?? [])) {
		const lore = loreSlugFor(loreNames, name);
		const hero = heroes.get(foldName(name));
		if (lore) targets[name] = { lore };
		else if (hero) targets[name] = { hero };
	}

	return targets;
};
