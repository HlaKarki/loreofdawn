import { type Difference, diffJson } from "./diff-json";

export type ApiResponse = { status: number; body: string };

const parseBody = (body: string, ignoreKeys: readonly string[]): unknown => {
	let parsed: unknown;
	try {
		parsed = JSON.parse(body);
	} catch {
		return body;
	}
	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return parsed;
	return Object.fromEntries(Object.entries(parsed).filter(([key]) => !ignoreKeys.includes(key)));
};

export const compareResponses = (
	a: ApiResponse,
	b: ApiResponse,
	ignoreKeys: readonly string[] = [],
): Difference[] => [
	...(a.status === b.status ? [] : [{ path: "status", a: a.status, b: b.status }]),
	...diffJson(parseBody(a.body, ignoreKeys), parseBody(b.body, ignoreKeys)),
];
