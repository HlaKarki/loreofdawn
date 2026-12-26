import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURE_DIR, fixtureFile } from "../lib/fixture-path";

export const fixture = <T>(path: string, query?: Record<string, string>): T =>
	JSON.parse(readFileSync(join(FIXTURE_DIR, fixtureFile({ path, query })), "utf8")) as T;

export const exactly = (name: string): RegExp =>
	new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
