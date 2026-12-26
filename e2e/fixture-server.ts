import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { FIXTURE_DIR, fixtureFile } from "./lib/fixture-path";
import { FIXTURE_PORT } from "./lib/ports";
import { requestKey, routeKey } from "./lib/route-url";
import { API_ROUTES } from "./routes";

const { values } = parseArgs({
	options: {
		dir: { type: "string", default: FIXTURE_DIR },
		port: { type: "string", default: String(FIXTURE_PORT) },
	},
});

const routes = new Map(API_ROUTES.map((route) => [routeKey(route), route]));
const unmatched: string[] = [];

const server = createServer(async (request, response) => {
	const url = new URL(request.url ?? "/", "http://127.0.0.1");
	const send = (status: number, body: string) => {
		response.writeHead(status, {
			"Content-Type": "application/json",
			"Access-Control-Allow-Origin": "*",
		});
		response.end(body);
	};

	if (url.pathname === "/__health") return send(200, "{}");
	if (url.pathname === "/__unmatched") return send(200, JSON.stringify(unmatched.splice(0)));

	const route = request.method === "GET" ? routes.get(requestKey(url)) : undefined;
	if (route) {
		try {
			const body = await readFile(join(values.dir, fixtureFile(route)), "utf8");
			return send(route.status ?? 200, body);
		} catch (error) {
			console.error(error);
		}
	}
	unmatched.push(`${request.method} ${request.url}`);
	console.error(`unmatched ${request.method} ${request.url}`);
	send(404, JSON.stringify({ error: "No fixture" }));
});

server.listen(Number(values.port), "127.0.0.1", () => {
	console.log(`Fixture server on http://127.0.0.1:${values.port}`);
});
