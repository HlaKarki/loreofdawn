import type { RankId } from "@repo/utils";
import type { MlRecords } from "./ml-api.client";

export type Answer = { ids: ReadonlySet<number>; records: number; total: number | undefined };

// A row of another rank is stored under that rank, and says nothing about the one asked for.
export const toAnswer = (
	rows: { id: number; rank?: string }[],
	{ records, total }: MlRecords<unknown>,
	rank?: RankId,
): Answer => ({
	ids: new Set(rows.filter((row) => !rank || row.rank === rank).map((row) => row.id)),
	records: records.length,
	total,
});

// Only a whole answer proves a hero is gone, so any gap here keeps every row.
export function answerGap(
	{ ids, records, total }: Answer,
	roster: ReadonlySet<number>,
): string | undefined {
	if (records === 0) return "the game sent no records";
	if (typeof total !== "number") return "the game sent no total";
	if (ids.size < total) return `only ${ids.size} of ${total} records are usable`;
	const missing = [...roster].filter((id) => !ids.has(id)).length;
	if (missing) return `the answer lacks ${missing} listed heroes`;
}
