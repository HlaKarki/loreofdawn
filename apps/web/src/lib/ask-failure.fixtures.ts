import type { ApiErrorBody } from "@repo/database";

export const outOfCredits = {
	error: "Insufficient credits",
	code: "insufficient_credits",
	details: "You have no credits left.",
	resetAt: new Date(2027, 0, 5, 12).getTime(),
} satisfies ApiErrorBody;
