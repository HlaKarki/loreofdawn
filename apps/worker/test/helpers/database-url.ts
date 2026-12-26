export const DEFAULT_TEST_DATABASE_URL =
	"postgres://postgres@127.0.0.1:54329/loreofdawn_test";

// postgres.js and `new URL` can pick different hosts from one string, so only this plain form passes.
const LOCAL_TEST_URL =
	/^postgres(?:ql)?:\/\/[\w.-]+(?::[\w.-]*)?@(?:127\.0\.0\.1|localhost)(?::\d+)?\/\w+_test$/;

export function resolveTestDatabaseUrl(override: string | undefined) {
	const url = override || DEFAULT_TEST_DATABASE_URL;
	if (!LOCAL_TEST_URL.test(url)) {
		throw new Error(
			"Refusing to connect: TEST_DATABASE_URL must be postgres://user@127.0.0.1 or localhost, with a database name ending in _test and no query string",
		);
	}
	return url;
}
