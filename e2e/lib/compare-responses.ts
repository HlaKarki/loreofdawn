import type { ApiRoute } from "../routes";
import { type Difference, diffJson } from "./diff-json";

export type ApiResponse = { status: number; body: string };

type ParsedBody = { isJson: boolean; value: unknown };

const parseBody = (body: string, ignoreKeys: readonly string[]): ParsedBody => {
	let value: unknown;
	try {
		value = JSON.parse(body);
	} catch {
		return { isJson: false, value: body };
	}
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		return { isJson: true, value };
	}
	const kept = Object.entries(value).filter(([key]) => !ignoreKeys.includes(key));
	return { isJson: true, value: Object.fromEntries(kept) };
};

const compareBodies = (a: string, b: string, ignoreKeys: readonly string[]): Difference[] => {
	const left = parseBody(a, ignoreKeys);
	const right = parseBody(b, ignoreKeys);
	if (left.isJson !== right.isJson) return [{ path: "body", a, b }];
	return diffJson(left.value, right.value);
};

export const compareRoute = (route: ApiRoute, a: ApiResponse, b: ApiResponse): Difference[] => {
	const expected = route.status ?? 200;
	const status =
		a.status === expected && b.status === expected
			? []
			: [{ path: `status (expected ${expected})`, a: a.status, b: b.status }];
	return [...status, ...compareBodies(a.body, b.body, route.ignoreKeys ?? [])];
};
