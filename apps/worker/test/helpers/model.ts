import { network } from "./network";

const MODEL_URL = "https://api.deepseek.com/chat/completions";

type Reply = () => Response | Promise<Response>;

export const says =
	(content: string): Reply =>
	() =>
		Response.json({
			id: "chatcmpl-test",
			object: "chat.completion",
			created: 0,
			model: "deepseek-chat",
			choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
			usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 },
		});

export const UPSTREAM_DETAIL = "upstream-secret-detail";

// A 401 is not retried by the SDK, so failing tests do not wait on backoff.
export const rejects: Reply = () =>
	Response.json(
		{ error: { message: UPSTREAM_DETAIL, type: "authentication_error" } },
		{ status: 401, headers: { "x-upstream-trace": "upstream-trace-id" } },
	);

// Only the SQL step asks for JSON output, which tells the two model calls apart.
export function serveModel(replies: { sql: Reply; answer?: Reply }) {
	network.use(async (request) => {
		if (request.url !== MODEL_URL) return null;
		const body = (await request.json()) as { response_format?: unknown };
		if (body.response_format) return replies.sql();
		return replies.answer ? replies.answer() : null;
	});
}
