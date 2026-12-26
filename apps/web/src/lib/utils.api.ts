import { env } from "@/env";

// The API caps `limit` at this, so asking for it returns every hero until the roster passes it.
export const ALL_HEROES_LIMIT = 500;

export const makeUrl = (endpoint: string) => {
	return `${env.VITE_SERVER_URL}${endpoint}`;
};
