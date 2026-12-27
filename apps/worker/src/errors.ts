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
