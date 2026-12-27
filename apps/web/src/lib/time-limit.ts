export const TOKEN_TIMEOUT_MS = 10_000;

export const withTimeLimit = async <T>(work: Promise<T>, limitMs: number) => {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const limit = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error(`No answer within ${limitMs} ms`)), limitMs);
	});
	try {
		return await Promise.race([work, limit]);
	} finally {
		clearTimeout(timer);
	}
};
