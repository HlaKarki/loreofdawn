import { eq } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { toUrlName } from "@/services/ml-sync/ml-transform";

export const matchesName = (urlNameColumn: AnyPgColumn, name: string) =>
	eq(urlNameColumn, toUrlName(name));

export const containsText = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;
