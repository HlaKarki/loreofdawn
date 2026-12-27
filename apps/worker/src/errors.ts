import { ASK_RATE_LIMIT } from "@/durable-objects/rateLimitBucket";

export const RATE_LIMITED = {
	error: "Too Many Requests",
	code: "rate_limited",
	details: `The limit is ${ASK_RATE_LIMIT.capacity} questions per ${ASK_RATE_LIMIT.windowSeconds} seconds. Please wait and try again.`,
};

export const MODEL_FAILED_STATUS = 500;

export const MODEL_FAILED = {
	error: "AI request failed",
	code: "model_failed",
	details: "The AI model could not answer. Please try again.",
};

export const QUERY_FAILED = {
	error: "Query failed",
	code: "query_failed",
	details: "The query for this question could not be run. Try rephrasing it.",
};

export const CREDIT_DEDUCTION_FAILED = {
	error: "Credit deduction failed",
	code: "credit_deduction_failed",
	details: "Please try again. Your request was not charged.",
};

export const USER_NOT_FOUND = { error: "User not found", code: "user_not_found" };

export const AUTH_REQUIRED = {
	error: "Authentication required",
	code: "auth_required",
	message: "Sign in to use AI features",
};

export const INVALID_TOKEN = { error: "Invalid token", code: "invalid_token" };

export const TOKEN_WITHOUT_USER = { error: "invalid token", code: "token_without_user" };

export const invalidRequest = <Details>(details: Details) => ({
	error: "Invalid request",
	code: "invalid_request",
	details,
});

export const queryRejected = (details: string) => ({
	error: "Invalid query",
	code: "query_rejected",
	details,
});

export const outOfCredits = (resetAt: number) => ({
	error: "Insufficient credits",
	code: "insufficient_credits",
	details: `Your credits refill on ${new Date(resetAt).toUTCString()}.`,
});
