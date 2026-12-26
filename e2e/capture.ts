import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { fetchRoute } from "./lib/fetch-api";
import { FIXTURE_DIR, fixtureFile } from "./lib/fixture-path";
import { routeLabel } from "./lib/route-url";
import { API_ROUTES } from "./routes";

const { values } = parseArgs({
	options: { base: { type: "string", default: "https://cf-api.loreofdawn.com" } },
});

const captured: { file: string; json: string }[] = [];
const failures: string[] = [];

for (const route of API_ROUTES) {
	const label = routeLabel(route);
	try {
		const { status, body } = await fetchRoute(values.base, route);
		const expected = route.status ?? 200;
		if (status !== expected) throw new Error(`status ${status}, expected ${expected}`);
		const json = `${JSON.stringify(JSON.parse(body), null, "\t")}\n`;
		captured.push({ file: fixtureFile(route), json });
		console.log(`${status} ${label}`);
	} catch (error) {
		failures.push(`${label}: ${String(error)}`);
	}
}

if (failures.length > 0) {
	console.error(`Nothing written, ${failures.length} routes failed:\n${failures.join("\n")}`);
	process.exit(1);
}

await rm(FIXTURE_DIR, { recursive: true, force: true });
for (const { file, json } of captured) {
	const target = join(FIXTURE_DIR, file);
	await mkdir(dirname(target), { recursive: true });
	await writeFile(target, json);
}
console.log(`Wrote ${captured.length} fixtures to ${FIXTURE_DIR}`);
