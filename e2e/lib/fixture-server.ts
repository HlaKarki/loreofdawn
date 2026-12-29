import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { API_ROUTES } from "../routes";
import { fixtureFile } from "./fixture-path";
import { requestKey, routeKey, routeLabel } from "./route-url";

export const createFixtureServer = (dir: string): Server => {
	const routes = new Map(API_ROUTES.map((route) => [routeKey(route), route]));
	const served: string[] = [];
	const unmatched: string[] = [];
	const overrides = new Map<string, string>();

	return createServer(async (request, response) => {
		const url = new URL(request.url ?? "/", "http://127.0.0.1");
		const send = (status: number, body: string) => {
			response.writeHead(status, {
				"Content-Type": "application/json",
				"Access-Control-Allow-Origin": "*",
			});
			response.end(body);
		};

		if (url.pathname === "/__health") return send(200, "{}");
		if (url.pathname === "/__served") return send(200, JSON.stringify(served));
		if (url.pathname === "/__reset") {
			served.length = 0;
			overrides.clear();
			return send(200, "{}");
		}
		// `with` is a status code, "empty" for an empty list, "drop" to cut the connection, or "hang".
		if (url.pathname === "/__answer") {
			overrides.set(url.searchParams.get("route")!, url.searchParams.get("with")!);
			return send(200, "{}");
		}
		if (url.pathname === "/__unmatched") return send(200, JSON.stringify(unmatched.splice(0)));

		try {
			const route = request.method === "GET" ? routes.get(requestKey(url)) : undefined;
			if (route) {
				const body = await readFile(join(dir, fixtureFile(route)), "utf8");
				served.push(routeLabel(route));
				const override = overrides.get(routeLabel(route));
				if (override === "hang") return;
				if (override === "drop") return response.destroy();
				if (override === "empty") return send(200, "[]");
				if (override) return send(Number(override), JSON.stringify({ error: "Asked to fail" }));
				return send(route.status ?? 200, body);
			}
		} catch (error) {
			console.error(error);
		}
		unmatched.push(`${request.method} ${request.url}`);
		console.error(`unmatched ${request.method} ${request.url}`);
		send(404, JSON.stringify({ error: "No fixture" }));
	});
};
