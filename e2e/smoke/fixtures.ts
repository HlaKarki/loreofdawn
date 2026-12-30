import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK, rankLabel, RANKS } from "../../packages/utils/src/ranks";
import { FIXTURE_DIR, fixtureFile } from "../lib/fixture-path";

export const BOARD_LABEL = rankLabel(BOARD_DEFAULT_RANK);
export const RATES = (rank: string) => `/v1/heroes/meta?name=all&rank=${rank}`;
export const DEFAULT_LABEL = rankLabel(DEFAULT_RANK);
export const RANK_NAME = new RegExp(`^(${RANKS.map((rank) => rank.label).join("|")})$`);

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
