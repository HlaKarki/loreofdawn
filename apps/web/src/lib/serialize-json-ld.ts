const ESCAPES: Record<string, string> = { "<": "\\u003c", ">": "\\u003e", "&": "\\u0026" };

export const serializeJsonLd = (data: Record<string, unknown>): string =>
	JSON.stringify(data).replace(/[<>&]/g, (char) => ESCAPES[char]);
