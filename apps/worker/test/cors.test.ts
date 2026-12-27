import { describe, expect, it } from "vitest";
import { app } from "../src/index";
import { ALLOWED_ORIGINS } from "../src/middleware/cors";
import { createApi } from "./helpers/api";

const SIGNED_IN_ROUTES = [
	["POST", "/v1/ai/ask"],
	["GET", "/v1/users/me"],
] as const;

async function preflight(method: string, path: string, origin: string) {
	return createApi().request(path, {
		method: "OPTIONS",
		headers: {
			Origin: origin,
			"Access-Control-Request-Method": method,
			"Access-Control-Request-Headers": "authorization",
		},
	});
}

describe("the allowed methods", () => {
	it("are exactly the ones the route table serves", async () => {
		// Middleware shows up in the table as ALL.
		const served = new Set(app.routes.map((route) => route.method).filter((m) => m !== "ALL"));

		const response = await preflight("GET", "/v1/users/me", ALLOWED_ORIGINS[0]);

		expect(response.headers.get("Access-Control-Allow-Methods")?.split(",").sort()).toEqual(
			[...served].sort(),
		);
	});
});

describe.each(SIGNED_IN_ROUTES)("a preflight for %s %s", (method, path) => {
	it.each(ALLOWED_ORIGINS)("from %s gets the CORS answer without a token", async (origin) => {
		const response = await preflight(method, path, origin);

		expect(response.status).toBe(204);
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe(origin);
		expect(response.headers.get("Access-Control-Allow-Credentials")).toBe("true");
		expect(response.headers.get("Access-Control-Allow-Headers")).toContain("Authorization");
	});
});
