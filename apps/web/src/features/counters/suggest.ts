import type { MlCounterEntry, MlHeroCounters } from "@repo/database";

export type Suggestion = {
	id: number;
	name: string;
	total: number;
	known: number;
	// One place per enemy, `null` where the data does not list the pair.
	against: (number | null)[];
};

const changeFor = (entries: MlCounterEntry[] | undefined, id: number) =>
	entries?.find((entry) => entry.id === id)?.increase_win_rate;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

// The data has 6 decimals, so round or float noise splits equal totals.
const comparable = (total: number) => Math.round(total * 1e6);

// The page prints one decimal of a percent, so a smaller lead would read as +0.0%.
const isAhead = (total: number) => Math.round(total * 1000) > 0;

export function suggest(
	matchups: readonly MlHeroCounters[],
	enemies: readonly number[],
): Suggestion[] {
	const byId = new Map(matchups.map((row) => [row.id, row]));

	const advantage = (candidate: MlHeroCounters, enemy: number) => {
		const opponent = byId.get(enemy);
		// The enemy's lists hold the enemy's own change in win rate, so their signs flip.
		const theirs = [
			changeFor(opponent?.best_counter, candidate.id),
			changeFor(opponent?.worst_counter, candidate.id),
		];
		const own = [
			changeFor(candidate.worst_counter, enemy),
			changeFor(candidate.best_counter, enemy),
		];
		const found = [...theirs.map((value) => value && -value), ...own].filter(
			(value) => value !== undefined,
		);
		return found.length > 0 ? sum(found) / found.length : null;
	};

	return matchups
		.filter((row) => !enemies.includes(row.id))
		.map((row) => {
			const against = enemies.map((enemy) => advantage(row, enemy));
			const found = against.filter((value) => value !== null);
			return { id: row.id, name: row.name, total: sum(found), known: found.length, against };
		})
		.filter((suggestion) => isAhead(suggestion.total))
		.sort(
			(a, b) =>
				comparable(b.total) - comparable(a.total) ||
				b.known - a.known ||
				a.name.localeCompare(b.name, "en-US"),
		);
}
