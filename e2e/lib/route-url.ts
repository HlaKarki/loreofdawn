import type { ApiRoute } from "../routes";

const PLACEHOLDER_BASE = "http://fixture.invalid";

export const pathSegments = (url: URL): string[] =>
	url.pathname.split("/").filter(Boolean).map(decodeURIComponent);

export const sortedQuery = (url: URL): [string, string][] =>
	[...url.searchParams].sort(([keyA, valueA], [keyB, valueB]) => {
		const a = `${keyA}=${valueA}`;
		const b = `${keyB}=${valueB}`;
		return a < b ? -1 : a > b ? 1 : 0;
	});

export const routeUrl = (route: ApiRoute, base: string = PLACEHOLDER_BASE): URL => {
	const url = new URL(base);
	const prefix = url.pathname.replace(/\/+$/, "");
	const path = route.path.split("/").map(encodeURIComponent).join("/");
	url.pathname = `${prefix}${path}`;
	url.search = new URLSearchParams(route.query).toString();
	return url;
};

// Empty segments stay in the key because the API answers a trailing slash with 404.
export const requestKey = (url: URL): string =>
	JSON.stringify([url.pathname.split("/").map(decodeURIComponent), sortedQuery(url)]);

export const routeKey = (route: ApiRoute): string => requestKey(routeUrl(route));

export const routeLabel = (route: ApiRoute): string => {
	const query = sortedQuery(routeUrl(route))
		.map(([key, value]) => `${key}=${value}`)
		.join("&");
	return query ? `${route.path}?${query}` : route.path;
};
