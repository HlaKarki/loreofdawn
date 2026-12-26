import { eq, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { foldName } from "@/services/ml-sync/ml-transform";

export const matchesName = (urlNameColumn: AnyPgColumn, name: string) =>
	eq(sql`regexp_replace(lower(${urlNameColumn}), '[^a-z0-9]+', '_', 'g')`, foldName(name));

export const containsText = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;
