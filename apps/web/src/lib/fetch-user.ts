import type { userSchemaType } from "@repo/database";

export const fetchUser = async (url: string, token: string | null) => {
	const response = await fetch(url, {
		headers: { Authorization: `Bearer ${token}` },
	});
	if (!response.ok) throw new Error(`Failed to load your account: ${response.status}`);

	return (await response.json()) as userSchemaType;
};
