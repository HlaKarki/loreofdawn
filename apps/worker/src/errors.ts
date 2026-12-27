import type { ApiErrorBody } from "@repo/database";
import type { ZodIssue } from "zod";
import { ASK_RATE_LIMIT } from "@/durable-objects/rateLimitBucket";

const SIGN_IN_AGAIN = "Sign in and try again.";

export const RATE_LIMITED = {
	error: "Too Many Requests",
	code: "rate_limited",
	details: `The limit is ${ASK_RATE_LIMIT.capacity} questions per ${ASK_RATE_LIMIT.windowSeconds} seconds. Please wait and try again.`,
} satisfies ApiErrorBody;

export const MODEL_FAILED_STATUS = 500;

export const MODEL_FAILED = {
	error: "AI request failed",
	code: "model_failed",
	details: "The AI model could not answer. Please try again.",
} satisfies ApiErrorBody;

export const QUERY_FAILED = {
	error: "Query failed",
	code: "query_failed",
	details: "The query for this question could not be run. Try rephrasing it.",
} satisfies ApiErrorBody;

export const CREDIT_DEDUCTION_FAILED = {
	error: "Credit deduction failed",
	code: "credit_deduction_failed",
	details: "Please try again. Your request was not charged.",
} satisfies ApiErrorBody;

export const USER_NOT_FOUND = {
	error: "User not found",
	code: "user_not_found",
	details: "Your account is not set up yet. Try again in a minute.",
} satisfies ApiErrorBody;

export const AUTH_REQUIRED = {
	error: "Authentication required",
	code: "auth_required",
	details: SIGN_IN_AGAIN,
} satisfies ApiErrorBody;

export const INVALID_TOKEN = {
	error: "Invalid token",
	code: "invalid_token",
	details: SIGN_IN_AGAIN,
} satisfies ApiErrorBody;

export const TOKEN_WITHOUT_USER = {
	error: "Invalid token",
	code: "token_without_user",
	details: SIGN_IN_AGAIN,
} satisfies ApiErrorBody;

export const INTERNAL_ERROR = {
	error: "Internal server error",
	code: "internal_error",
	details: "Something went wrong. Please try again.",
} satisfies ApiErrorBody;

const describeIssue = ({ path, message }: ZodIssue) =>
	path.length > 0 ? `${path.join(".")}: ${message}` : message;

export const invalidRequest = (issues: ZodIssue[]) =>
	({
		error: "Invalid request",
		code: "invalid_request",
		details: issues.map(describeIssue).join("; "),
	}) satisfies ApiErrorBody;

export const queryRejected = (details: string) =>
	({
		error: "Invalid query",
		code: "query_rejected",
		details,
	}) satisfies ApiErrorBody;

export const outOfCredits = (resetAt: number) =>
	({
		error: "Insufficient credits",
		code: "insufficient_credits",
		details: "You have no credits left.",
		resetAt,
	}) satisfies ApiErrorBody;
