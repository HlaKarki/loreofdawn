export type Difference = { path: string; a: unknown; b: unknown };

export const MISSING = "<missing>";

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

export const diffJson = (a: unknown, b: unknown, path = "$"): Difference[] => {
	if (Array.isArray(a) && Array.isArray(b)) {
		const length = Math.max(a.length, b.length);
		return Array.from({ length }, (_, index) =>
			diffJson(
				index < a.length ? a[index] : MISSING,
				index < b.length ? b[index] : MISSING,
				`${path}[${index}]`,
			),
		).flat();
	}
	if (isRecord(a) && isRecord(b)) {
		const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
		return keys.flatMap((key) =>
			diffJson(
				Object.hasOwn(a, key) ? a[key] : MISSING,
				Object.hasOwn(b, key) ? b[key] : MISSING,
				`${path}.${key}`,
			),
		);
	}
	return Object.is(a, b) ? [] : [{ path, a, b }];
};
