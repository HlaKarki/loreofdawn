import { setTimeout as sleep } from "node:timers/promises";
import type { ApiRoute } from "../routes";
import type { ApiResponse } from "./compare-responses";
import { routeUrl } from "./route-url";

const PAUSE_MS = 250;

export const fetchRoute = async (base: string, route: ApiRoute): Promise<ApiResponse> => {
	await sleep(PAUSE_MS);
	const response = await fetch(routeUrl(route, base), {
		method: "GET",
		headers: { "User-Agent": "api-check/1.0", Accept: "application/json" },
		signal: AbortSignal.timeout(30_000),
	});
	return { status: response.status, body: await response.text() };
};
