import { eq, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

export const toUrlName = (name: string) => name.trim().toLowerCase().replaceAll(" ", "_");

// Site links spell one name several ways, so a lookup folds both the request and the column.
const NAME_GAP = "[^a-z0-9]+";
const NAME_JOIN = "_";

export const foldName = (name: string) =>
	name.trim().toLowerCase().replace(new RegExp(NAME_GAP, "g"), NAME_JOIN);

const foldColumn = (column: AnyPgColumn) =>
	sql`regexp_replace(lower(${column}), ${NAME_GAP}, ${NAME_JOIN}, 'g')`;

export const matchesName = (urlNameColumn: AnyPgColumn, name: string) =>
	eq(foldColumn(urlNameColumn), foldName(name));

export const containsText = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;
