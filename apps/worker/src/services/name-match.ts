import { eq } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { foldColumn, foldName } from "@/services/ml-sync/ml-transform";

export const matchesName = (urlNameColumn: AnyPgColumn, name: string) =>
	eq(foldColumn(urlNameColumn), foldName(name));

export const containsText = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;
