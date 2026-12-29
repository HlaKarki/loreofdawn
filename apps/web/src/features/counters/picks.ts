import { foldName } from "@/lib/utils";

export const MAX_ENEMIES = 5;

type Named = { name: string; urlName: string };

export function parsePicks<T extends Named>(heroes: readonly T[], param: unknown): T[] {
	const byName = new Map(heroes.map((hero) => [foldName(hero.urlName), hero]));
	const picks = String(param ?? "")
		.split(",")
		.flatMap((name) => byName.get(foldName(name)) ?? []);

	return [...new Set(picks)].slice(0, MAX_ENEMIES);
}

export const formatPicks = (picks: readonly Named[]) =>
	picks.map((hero) => hero.urlName).join(",") || undefined;

export const togglePick = <T extends Named>(picks: readonly T[], hero: T): T[] =>
	picks.includes(hero)
		? picks.filter((pick) => pick !== hero)
		: [...picks, hero].slice(0, MAX_ENEMIES);

// Drops punctuation and spaces so "xbo" finds X.Borg without the dot.
const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

export function searchHeroes<T extends Named>(heroes: readonly T[], query: string): T[] {
	const wanted = squash(query);
	const starts = (hero: T) => Number(squash(hero.name).startsWith(wanted));

	return heroes
		.filter((hero) => squash(hero.name).includes(wanted))
		.sort((a, b) => starts(b) - starts(a));
}
