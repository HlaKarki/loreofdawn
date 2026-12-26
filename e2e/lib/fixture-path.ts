import { fileURLToPath } from "node:url";
import type { ApiRoute } from "../routes";
import { pathSegments, routeUrl, sortedQuery } from "./route-url";

export const FIXTURE_DIR = fileURLToPath(new URL("../fixtures/api", import.meta.url));

export const fixtureFile = (route: ApiRoute): string => {
	const url = routeUrl(route);
	const segments = pathSegments(url).map(encodeURIComponent);
	const query = sortedQuery(url)
		.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
		.join("&");
	const last = segments.pop() ?? "root";
	const name = query ? `${last}@${query}` : last;
	return [...segments, `${name}.json`].join("/");
};
