export const TEST_DATABASE = {
	container: "loreofdawn-test-db",
	image: "postgres:17",
	host: "127.0.0.1",
	port: 54329,
	user: "postgres",
	name: "loreofdawn_test",
} as const;

const { host, port, user, name } = TEST_DATABASE;
export const DEFAULT_TEST_DATABASE_URL = `postgres://${user}@${host}:${port}/${name}`;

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
