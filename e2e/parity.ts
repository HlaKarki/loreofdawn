import { parseArgs } from "node:util";
import { compareRoute } from "./lib/compare-responses";
import { fetchRoute } from "./lib/fetch-api";
import { routeLabel } from "./lib/route-url";
import { PARITY_SKIPS } from "./parity-skips";
import { API_ROUTES } from "./routes";

const MAX_LINES = 5;
const MAX_VALUE = 100;

const { values } = parseArgs({ options: { a: { type: "string" }, b: { type: "string" } } });
const { a, b } = values;
if (!a || !b) {
	console.error("Usage: bun run api:parity --a <baseUrl> --b <baseUrl>");
	console.error(
		"Base B needs its own empty KV namespace. The API reads its KV cache before it computes, so a shared namespace returns A's payload from B.",
	);
	process.exit(2);
}

const labels = new Set(API_ROUTES.map(routeLabel));
const staleSkips = PARITY_SKIPS.filter((skip) => !labels.has(skip.route));
if (staleSkips.length > 0) {
	console.error(`Unknown skipped routes: ${staleSkips.map((skip) => skip.route).join(", ")}`);
	process.exit(2);
}

const show = (value: unknown) => {
	const text = JSON.stringify(value) ?? String(value);
	return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}...` : text;
};

let differing = 0;
let skipped = 0;

for (const route of API_ROUTES) {
	const label = routeLabel(route);
	const skip = PARITY_SKIPS.find((entry) => entry.route === label);
	if (skip) {
		skipped++;
		console.log(`skip ${label} (${skip.reason})`);
		continue;
	}
	try {
		const left = await fetchRoute(a, route);
		const right = await fetchRoute(b, route);
		const differences = compareRoute(route, left, right);
		if (differences.length === 0) {
			console.log(`same ${left.status} ${label}`);
			continue;
		}
		differing++;
		console.log(`DIFF ${label} (${differences.length} differences)`);
		for (const { path, a: before, b: after } of differences.slice(0, MAX_LINES)) {
			console.log(`  ${path}: ${show(before)} vs ${show(after)}`);
		}
	} catch (error) {
		differing++;
		console.log(`DIFF ${label} (request failed: ${String(error)})`);
	}
}

console.log(`${API_ROUTES.length} routes, ${differing} differ, ${skipped} skipped`);
process.exit(differing === 0 ? 0 : 1);
