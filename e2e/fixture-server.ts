import { parseArgs } from "node:util";
import { FIXTURE_DIR } from "./lib/fixture-path";
import { createFixtureServer } from "./lib/fixture-server";
import { FIXTURE_PORT } from "./lib/ports";

const { values } = parseArgs({
	options: {
		dir: { type: "string", default: FIXTURE_DIR },
		port: { type: "string", default: String(FIXTURE_PORT) },
	},
});

createFixtureServer(values.dir).listen(Number(values.port), "127.0.0.1", () => {
	console.log(`Fixture server on http://127.0.0.1:${values.port}`);
});
