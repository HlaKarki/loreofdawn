import { cors } from "hono/cors";

const SITE_ORIGIN = "https://loreofdawn.com";

export const ALLOWED_ORIGINS = [
	SITE_ORIGIN,
	"https://www.loreofdawn.com",
	"https://cf-api.loreofdawn.com",
	"https://clerk.auth.loreofdawn.com",
	"https://api.clerk.com",
	"http://localhost:1201",
];

export const corsPolicy = cors({
	origin: (origin) => (ALLOWED_ORIGINS.includes(origin) ? origin : SITE_ORIGIN),
	credentials: true,
	allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
	allowHeaders: ["Content-Type", "Authorization", "User-Agent", "user-agent"],
});
