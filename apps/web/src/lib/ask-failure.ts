import type { ApiErrorBody, ApiErrorCode } from "@repo/database";
import { z } from "zod";

import { resetDateLabel } from "@/lib/credits";

export const UNREACHABLE = "Could not reach Lore of Dawn. Check your connection and try again.";
export const UNEXPECTED_FAILURE = "Something went wrong. Please try again.";

const OUT_OF_CREDITS = "insufficient_credits" satisfies ApiErrorCode;

const visibleText = z.string().regex(/\S/);
const errorFields = { error: visibleText, details: visibleText };

const apiErrorBody = z.union([
	z.object({ ...errorFields, code: z.literal(OUT_OF_CREDITS), resetAt: z.number() }),
	z.object({
		...errorFields,
		// A newer API can send a code this build does not know, so accept any other string.
		code: z.custom<Exclude<ApiErrorCode, typeof OUT_OF_CREDITS>>(
			(code) => typeof code === "string" && code !== OUT_OF_CREDITS,
		),
	}),
]) satisfies z.ZodType<ApiErrorBody>;

const parseJson = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
};

export const askFailureMessage = (error: Error) => {
	// `fetch` rejects with a TypeError when the request never gets an answer.
	if (error instanceof TypeError) return UNREACHABLE;

	const parsed = apiErrorBody.safeParse(parseJson(error.message));
	if (!parsed.success) return UNEXPECTED_FAILURE;

	const body: ApiErrorBody = parsed.data;
	if (body.code !== OUT_OF_CREDITS) return body.details;
	return `${body.details} They refill on ${resetDateLabel(body.resetAt)}.`;
};
