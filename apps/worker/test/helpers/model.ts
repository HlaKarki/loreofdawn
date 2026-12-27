import { MODEL } from "../../src/services/ai.service";
import { network } from "./network";

export const MODEL_URL = "https://api.deepseek.com/chat/completions";

type Reply = () => Response | Promise<Response>;

type ModelRequest = { response_format?: unknown; messages: { content: string }[] };
type ReplyTo = (sent: ModelRequest, signal: AbortSignal) => Response | Promise<Response>;

export const says =
	(content: string): Reply =>
	() =>
		Response.json({
			id: "chatcmpl-test",
			object: "chat.completion",
			created: 0,
			model: MODEL.id,
			choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
			usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 },
		});

const streamEvent = (delta: object, finishReason: string | null) =>
	`data: ${JSON.stringify({
		id: "chatcmpl-test",
		object: "chat.completion.chunk",
		created: 0,
		model: MODEL.id,
		choices: [{ index: 0, delta, finish_reason: finishReason }],
	})}\n\n`;

export const UPSTREAM_DETAIL = "upstream-secret-detail";

const textEvents = (chunks: string[]) =>
	chunks.map((content) => streamEvent({ role: "assistant", content }, null)).join("");

const DONE = `${streamEvent({}, "stop")}data: [DONE]\n\n`;

const eventStream = (body: BodyInit) =>
	new Response(body, { headers: { "content-type": "text/event-stream" } });

export const streams =
	(...chunks: string[]): Reply =>
	() =>
		eventStream(`${textEvents(chunks)}${DONE}`);

// The model reports an error after these chunks and then carries on, so the reader has to stop itself.
export const fails =
	(...chunks: string[]): Reply =>
	() => {
		const error = `data: ${JSON.stringify({ error: { message: UPSTREAM_DETAIL } })}\n\n`;
		return eventStream(`${textEvents(chunks)}${error}${textEvents(["after the error"])}${DONE}`);
	};

function openStream(
	chunks: string[],
	then: (controller: ReadableStreamDefaultController) => Promise<void>,
) {
	let sent = false;
	return eventStream(
		new ReadableStream({
			pull(controller) {
				if (sent) return then(controller);
				sent = true;
				controller.enqueue(new TextEncoder().encode(textEvents(chunks)));
			},
		}),
	);
}

// Erroring a stream discards what is still queued, so the chunks get a tick to be read first.
export const drops =
	(...chunks: string[]): Reply =>
	() =>
		openStream(chunks, async (controller) => {
			await new Promise((resolve) => setTimeout(resolve));
			controller.error(new Error(UPSTREAM_DETAIL));
		});

export const stalls =
	(...chunks: string[]): Reply =>
	() =>
		openStream(chunks, () => new Promise<void>(() => {}));

// Real `fetch` fails a pending call or body read when its signal aborts, so the next three do too.
const onAbort = (signal: AbortSignal, fail: (reason: unknown) => void) =>
	signal.addEventListener("abort", () => fail(signal.reason), { once: true });

export const neverAnswers: ReplyTo = (_sent, signal) =>
	new Promise<never>((_, reject) => onAbort(signal, reject));

export const neverSends: ReplyTo = (_sent, signal) =>
	eventStream(
		new ReadableStream({
			start: (controller) => onAbort(signal, (reason) => controller.error(reason)),
		}),
	);

export const pausesAfter =
	(first: string, pauseMs: number, rest: string): ReplyTo =>
	(_sent, signal) =>
		eventStream(
			new ReadableStream({
				start: (controller) => {
					const send = (events: string) => controller.enqueue(new TextEncoder().encode(events));
					send(textEvents([first]));
					const later = setTimeout(() => {
						send(`${textEvents([rest])}${DONE}`);
						controller.close();
					}, pauseMs);
					onAbort(signal, (reason) => {
						clearTimeout(later);
						controller.error(reason);
					});
				},
			}),
		);

// A 401 is not retried by the SDK, so failing tests do not wait on backoff.
export const rejects: Reply = () =>
	Response.json(
		{ error: { message: UPSTREAM_DETAIL, type: "authentication_error" } },
		{ status: 401, headers: { "x-upstream-trace": "upstream-trace-id" } },
	);

// Only the SQL step asks for JSON output, which tells the two model calls apart.
export function serveModel(replies: { sql: ReplyTo; answer?: ReplyTo }) {
	network.use(async (request, signal) => {
		if (request.url !== MODEL_URL) return null;
		const body = (await request.json()) as ModelRequest;
		if (body.response_format) return replies.sql(body, signal);
		return replies.answer ? replies.answer(body, signal) : null;
	});
}
