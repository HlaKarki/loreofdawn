import type { UserCreditsResponse } from "@repo/database";

class UserFetchError extends Error {
	constructor(readonly status: number) {
		super(`Failed to load your account: ${status}`);
	}
}

export const shouldRetryUserFetch = (failureCount: number, error: Error) => {
	if (error instanceof UserFetchError && error.status >= 400 && error.status < 500) return false;
	return failureCount < 3;
};

export const fetchUser = async (url: string, token: string | null) => {
	const response = await fetch(url, {
		headers: { Authorization: `Bearer ${token}` },
	});
	if (!response.ok) throw new UserFetchError(response.status);

	return (await response.json()) as UserCreditsResponse;
};
