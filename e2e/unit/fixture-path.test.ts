import { describe, expect, it } from "vitest";
import { fixtureFile } from "../lib/fixture-path";
import { requestKey, routeKey, routeLabel, routeUrl } from "../lib/route-url";
import { BOARD_DEFAULT_RANK, DEFAULT_RANK } from "../../packages/utils/src/ranks";

describe("fixtureFile", () => {
	it("names the root route", () => {
		expect(fixtureFile({ path: "/" })).toBe("root.json");
	});

	it("nests by path and sorts the query", () => {
		const route = { path: "/v1/heroes/table", query: { rank: BOARD_DEFAULT_RANK, limit: "3" } };
		expect(fixtureFile(route)).toBe(`v1/heroes/table@limit=3&rank=${BOARD_DEFAULT_RANK}.json`);
	});

	it("escapes spaces and commas", () => {
		const route = {
			path: `/v1/heroes/Yi Sun-shin/${BOARD_DEFAULT_RANK}`,
			query: { sort: "-win_rate,pick_rate" },
		};
		expect(fixtureFile(route)).toBe(
			`v1/heroes/Yi%20Sun-shin/${BOARD_DEFAULT_RANK}@sort=-win_rate%2Cpick_rate.json`,
		);
	});
});

describe("requestKey", () => {
	const fromSite = (url: string) => requestKey(new URL(url, "http://127.0.0.1:4311"));

	it("matches the URL a browser builds from the site's template strings", () => {
		expect(fromSite(`/v1/heroes/chang'e/${DEFAULT_RANK}`)).toBe(
			routeKey({ path: `/v1/heroes/chang'e/${DEFAULT_RANK}` }),
		);
		expect(fromSite(`/v1/heroes/meta?rank=${BOARD_DEFAULT_RANK}&name=chang%27e`)).toBe(
			routeKey({ path: "/v1/heroes/meta", query: { name: "chang'e", rank: BOARD_DEFAULT_RANK } }),
		);
		expect(fromSite(`/v1/heroes/Popol%20and%20Kupa/${BOARD_DEFAULT_RANK}`)).toBe(
			routeKey({ path: `/v1/heroes/Popol and Kupa/${BOARD_DEFAULT_RANK}` }),
		);
	});

	it("keeps a trailing or doubled slash, which the API answers with 404", () => {
		expect(fromSite("/v1/wikis/")).not.toBe(routeKey({ path: "/v1/wikis" }));
		expect(fromSite("/v1//wikis")).not.toBe(routeKey({ path: "/v1/wikis" }));
		expect(fromSite("/")).toBe(routeKey({ path: "/" }));
	});

	it("keeps different query values apart", () => {
		expect(fromSite("/v1/heroes?limit=200")).not.toBe(fromSite("/v1/heroes?limit=100"));
		expect(fromSite("/v1/heroes")).not.toBe(fromSite("/v1/heroes?limit=100"));
	});
});

describe("routeUrl", () => {
	it("keeps a path prefix on the base URL", () => {
		const url = routeUrl({ path: "/v1/wikis" }, "https://example.com/api/");
		expect(url.toString()).toBe("https://example.com/api/v1/wikis");
	});

	it("labels a route with its sorted query", () => {
		expect(
			routeLabel({ path: "/v1/heroes", query: { rank: BOARD_DEFAULT_RANK, limit: "3" } }),
		).toBe(`/v1/heroes?limit=3&rank=${BOARD_DEFAULT_RANK}`);
	});
});
