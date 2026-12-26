import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../..", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "lint-gate-"));

afterAll(() => rmSync(dir, { recursive: true, force: true }));

const check = (source: string) => {
	const file = join(dir, "scratch.ts");
	writeFileSync(file, source);
	return spawnSync("bun", ["run", "check", file], { cwd: root, encoding: "utf8" });
};

describe("bun run check", () => {
	it("passes a clean file", () => {
		expect(check("export const value = 1;\n").status).toBe(0);
	});

	it("fails on a lint warning", () => {
		const result = check("debugger;\n");
		expect(result.stdout).toContain("no-debugger");
		expect(result.status).not.toBe(0);
	});
});
