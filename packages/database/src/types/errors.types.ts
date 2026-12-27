export type ApiErrorCode =
	| "auth_required"
	| "invalid_token"
	| "token_without_user"
	| "user_not_found"
	| "invalid_request"
	| "insufficient_credits"
	| "rate_limited"
	| "model_failed"
	| "query_rejected"
	| "query_failed"
	| "credit_deduction_failed"
	| "internal_error";

type ErrorFields = {
	error: string;
	details: string;
};

export type ApiErrorBody =
	| (ErrorFields & { code: Exclude<ApiErrorCode, "insufficient_credits"> })
	| (ErrorFields & { code: "insufficient_credits"; resetAt: number });
