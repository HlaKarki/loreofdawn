import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURE_DIR, fixtureFile } from "../lib/fixture-path";

export const fixture = <T>(path: string, query?: Record<string, string>): T =>
	JSON.parse(readFileSync(join(FIXTURE_DIR, fixtureFile({ path, query })), "utf8")) as T;

export const exactly = (name: string): RegExp =>
	new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

export const slugName = (slug: string): RegExp => exactly(slug.replaceAll("_", " "));

export const percent = (rate: number): string => `${(rate * 100).toFixed(1)}%`;

// The site picks its daily hero and lore from the UTC day number.
export const today = (): number => Math.floor(Date.now() / 86_400_000);

export const monthDay = (date: string): string =>
	new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
