export const READONLY_ROLE = "readonly_user";
export const READONLY_PASSWORD = "fake-readonly-password";

export function asReadonlyUser(databaseUrl: string) {
	const url = new URL(databaseUrl);
	url.username = READONLY_ROLE;
	url.password = READONLY_PASSWORD;
	return url.toString();
}
