// @vitest-environment happy-dom
import { ClerkAPIResponseError } from "@clerk/shared/error";
import { ClerkOfflineError } from "@clerk/tanstack-react-start/errors";
import { type ApiErrorBody, QUESTION_MAX_LENGTH, type UserCreditsResponse } from "@repo/database";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UNREACHABLE } from "@/lib/ask-failure";
import { outOfCredits } from "@/lib/ask-failure.fixtures";
import { resetDateLabel } from "@/lib/credits";
import { TOKEN_TIMEOUT_MS } from "@/lib/time-limit";
import { makeUrl } from "@/lib/utils.api";
import { AiChat } from "./AiChat";

const clerk = vi.hoisted(() => {
	vi.stubEnv("VITE_SERVER_URL", "https://api.test");
	vi.stubEnv("VITE_CLERK_PUBLISHABLE_KEY", "pk_test_fake");
	return { isSignedIn: true, getToken: vi.fn<() => Promise<string | null>>() };
});

vi.mock("@clerk/tanstack-react-start", () => ({
	useAuth: () => ({ isSignedIn: clerk.isSignedIn, getToken: clerk.getToken }),
	SignIn: () => <p>sign in form</p>,
}));

// happy-dom throws an unhandled rejection when an animation is cancelled, so hide `animate` from motion.
Reflect.deleteProperty(Element.prototype, "animate");

const ASK_URL = makeUrl("/v1/ai/ask");
const CREDITS_URL = makeUrl("/v1/users/me");

const user: UserCreditsResponse = {
	credits_remaining: 0,
	credits_total: 50,
	credits_reset_at: outOfCredits.resetAt,
};

const rateLimit = {
	error: "Too Many Requests",
	code: "rate_limited",
	details: "Please wait and try again.",
} satisfies ApiErrorBody;

const refused = async () => Response.json(outOfCredits, { status: 402 });
const rateLimited = async () => Response.json(rateLimit, { status: 429 });
const answered = async () => new Response("Bruno leads.");
const unreachable = async () => {
	throw new TypeError("Failed to fetch");
};

function serve(...askReplies: (() => Promise<Response>)[]) {
	const fetchStub = vi.fn(async (input: RequestInfo | URL) => {
		if (String(input) === CREDITS_URL) return Response.json(user);
		const reply = String(input) === ASK_URL ? askReplies.shift() : undefined;
		if (!reply) throw new Error(`Unexpected request: ${String(input)}`);
		return reply();
	});
	vi.stubGlobal("fetch", fetchStub);
	return (url: string) => fetchStub.mock.calls.filter(([input]) => String(input) === url).length;
}

function openDrawer(tokenTimeoutMs: number) {
	const client = new QueryClient();
	const app = () => (
		<QueryClientProvider client={client}>
			<AiChat tokenTimeoutMs={tokenTimeoutMs} />
		</QueryClientProvider>
	);
	const { rerender } = render(app());
	fireEvent.click(screen.getByText("DAWN"));

	return {
		setSignedIn: (isSignedIn: boolean) => {
			clerk.isSignedIn = isSignedIn;
			rerender(app());
		},
	};
}

const askButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Ask" });

function ask(question: string) {
	fireEvent.change(screen.getByRole("textbox"), { target: { value: question } });
	fireEvent.click(askButton());
}

// An open sign in dialog hides the drawer from role queries, so look through hidden nodes too.
const alertAnywhere = () => screen.queryByRole("alert", { hidden: true });

const isBusy = () => {
	const button = screen.getByRole<HTMLButtonElement>("button", { name: "Ask", hidden: true });

	return {
		textbox: screen.getByRole<HTMLTextAreaElement>("textbox", { hidden: true }).disabled,
		button: button.disabled,
		spinner: button.getAttribute("aria-busy") === "true",
	};
};
const BUSY = { textbox: true, button: true, spinner: true };
const READY = { textbox: false, button: false, spinner: false };

function pendingToken() {
	const token = Promise.withResolvers<string | null>();
	clerk.getToken.mockReturnValue(token.promise);
	return token;
}

beforeEach(() => {
	clerk.isSignedIn = true;
	clerk.getToken.mockResolvedValue("session-token");
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("ASK DAWN", () => {
	it("says why there are no credits and when they refill, and reloads the balance", async () => {
		const requests = serve(refused);
		openDrawer(TOKEN_TIMEOUT_MS);
		await waitFor(() => expect(requests(CREDITS_URL)).toBe(1));

		ask("who?");

		expect((await screen.findByRole("alert")).textContent).toBe(
			`${outOfCredits.details} They refill on ${resetDateLabel(outOfCredits.resetAt)}.`,
		);
		await waitFor(() => expect(requests(CREDITS_URL)).toBe(2));
		expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("who?");
	});

	it("reloads the balance after an answer", async () => {
		const requests = serve(answered);
		openDrawer(TOKEN_TIMEOUT_MS);
		await waitFor(() => expect(requests(CREDITS_URL)).toBe(1));

		ask("who?");

		await waitFor(() => expect(requests(CREDITS_URL)).toBe(2));
	});

	it("says the API could not be reached when the request fails", async () => {
		serve(unreachable);
		openDrawer(TOKEN_TIMEOUT_MS);

		ask("who?");

		expect((await screen.findByRole("alert")).textContent).toBe(UNREACHABLE);
	});

	it("shows the answer and no alert", async () => {
		serve(answered);
		openDrawer(TOKEN_TIMEOUT_MS);

		ask("who?");

		expect(await screen.findByText("Bruno leads.")).toBeDefined();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it.each(["", "   "])("does not send the question %j", async (question) => {
		const requests = serve();
		openDrawer(TOKEN_TIMEOUT_MS);

		await act(async () => ask(question));

		expect(askButton().disabled).toBe(true);
		expect(requests(ASK_URL)).toBe(0);
	});

	it("stops the question at the length the API accepts", () => {
		serve();
		openDrawer(TOKEN_TIMEOUT_MS);

		expect(screen.getByRole<HTMLTextAreaElement>("textbox").maxLength).toBe(QUESTION_MAX_LENGTH);
	});

	it("names the send button and hides its icon from screen readers", () => {
		serve();
		openDrawer(TOKEN_TIMEOUT_MS);

		const icon = askButton().querySelector("svg");

		expect(askButton().getAttribute("aria-label")).toBe("Ask");
		expect(icon?.getAttribute("aria-hidden")).toBe("true");
		expect(icon?.textContent).toBe("");
	});

	it("opens once a signed out visitor has signed in", () => {
		serve();
		clerk.isSignedIn = false;
		const session = openDrawer(TOKEN_TIMEOUT_MS);
		expect(screen.getByText("sign in form")).toBeDefined();
		expect(screen.queryByRole("textbox")).toBeNull();

		session.setSignedIn(true);

		expect(screen.queryByText("sign in form")).toBeNull();
		expect(screen.getByRole("textbox")).toBeDefined();
	});

	it("asks for a new sign in when the session has ended, and sends nothing", async () => {
		clerk.getToken.mockResolvedValue(null);
		const requests = serve();
		const session = openDrawer(TOKEN_TIMEOUT_MS);

		await act(async () => ask("who?"));

		expect(screen.getByText("sign in form")).toBeDefined();
		expect(isBusy()).toEqual(READY);
		expect(requests(ASK_URL)).toBe(0);

		session.setSignedIn(false);
		session.setSignedIn(true);

		expect(screen.queryByText("sign in form")).toBeNull();
		expect(isBusy()).toEqual(READY);
		expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("who?");
	});

	it("drops the alert when the visitor signs in again", async () => {
		serve(rateLimited);
		const session = openDrawer(TOKEN_TIMEOUT_MS);
		ask("who?");
		await screen.findByRole("alert");

		session.setSignedIn(false);
		session.setSignedIn(true);

		expect(alertAnywhere()).toBeNull();
	});

	it("stays busy when the sign in changes while the token is fetched", () => {
		pendingToken();
		serve();
		const session = openDrawer(TOKEN_TIMEOUT_MS);
		ask("who?");

		session.setSignedIn(false);
		session.setSignedIn(true);

		expect(isBusy()).toEqual(BUSY);
	});

	it("says the API could not be reached when the token cannot be fetched, and sends nothing", async () => {
		clerk.getToken.mockRejectedValue(new ClerkOfflineError("offline"));
		const requests = serve();
		openDrawer(TOKEN_TIMEOUT_MS);

		ask("who?");

		expect((await screen.findByRole("alert")).textContent).toBe(UNREACHABLE);
		expect(requests(ASK_URL)).toBe(0);
	});

	const clerkRefusal = (status: number, ...codes: string[]) =>
		new ClerkAPIResponseError("refused", {
			status,
			data: codes.map((code) => ({ code, message: "refused" })),
		});

	it.each([
		["the session is no longer valid", clerkRefusal(401)],
		["the session state is invalid", clerkRefusal(422)],
		["the user is banned", clerkRefusal(403, "user_banned")],
	])("asks for a new sign in when %s, and sends nothing", async (_why, refusal) => {
		clerk.getToken.mockRejectedValue(refusal);
		const requests = serve();
		openDrawer(TOKEN_TIMEOUT_MS);

		await act(async () => ask("who?"));

		expect(screen.getByText("sign in form")).toBeDefined();
		expect(alertAnywhere()).toBeNull();
		expect(requests(ASK_URL)).toBe(0);
	});

	it.each([
		["429", clerkRefusal(429)],
		["404", clerkRefusal(404)],
		["403 with no ban code", clerkRefusal(403)],
		["500", clerkRefusal(500)],
	])("says the API could not be reached when Clerk answers %s", async (_answer, refusal) => {
		clerk.getToken.mockRejectedValue(refusal);
		const requests = serve();
		openDrawer(TOKEN_TIMEOUT_MS);

		await act(async () => ask("who?"));

		expect(screen.queryByText("sign in form")).toBeNull();
		expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
		expect(requests(ASK_URL)).toBe(0);
	});

	it("drops the token alert when the next question is sent", async () => {
		clerk.getToken.mockRejectedValue(new ClerkOfflineError("offline"));
		serve(answered);
		openDrawer(TOKEN_TIMEOUT_MS);
		ask("who?");
		await screen.findByRole("alert");

		clerk.getToken.mockResolvedValue("session-token");
		ask("who wins?");

		await screen.findByText("Bruno leads.");
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("drops the alert when the next question is sent", async () => {
		serve(refused, answered);
		openDrawer(TOKEN_TIMEOUT_MS);
		ask("who?");
		await screen.findByRole("alert");

		ask("who?");

		await screen.findByText("Bruno leads.");
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("gives up on a token that does not arrive within the limit", async () => {
		pendingToken();
		const requests = serve();
		openDrawer(20);

		ask("who?");

		expect((await screen.findByRole("alert")).textContent).toBe(UNREACHABLE);
		expect(isBusy()).toEqual(READY);
		expect(requests(ASK_URL)).toBe(0);
	});

	it("sends nothing when the token arrives after the limit", async () => {
		const token = pendingToken();
		const requests = serve(answered);
		openDrawer(20);
		ask("who?");
		await screen.findByRole("alert");

		await act(async () => token.resolve("session-token"));

		expect(requests(ASK_URL)).toBe(0);
		expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);
	});

	it("sends one question when the button is tapped twice while the token is fetched", async () => {
		const token = pendingToken();
		const requests = serve(answered, answered);
		openDrawer(TOKEN_TIMEOUT_MS);

		ask("who?");
		fireEvent.click(askButton());
		await act(async () => token.resolve("session-token"));

		await screen.findByText("Bruno leads.");
		expect(requests(ASK_URL)).toBe(1);
	});

	it("stays busy from the tap until the answer has ended", async () => {
		const token = pendingToken();
		const stream = new TransformStream<Uint8Array, Uint8Array>();
		serve(async () => new Response(stream.readable));
		openDrawer(TOKEN_TIMEOUT_MS);

		ask("who?");
		expect(isBusy()).toEqual(BUSY);

		await act(async () => token.resolve("session-token"));
		expect(isBusy()).toEqual(BUSY);

		await act(async () => stream.writable.close());
		await waitFor(() => expect(isBusy()).toEqual(READY));
	});

	it("drops an API alert when the session has ended by the next question", async () => {
		serve(rateLimited);
		openDrawer(TOKEN_TIMEOUT_MS);
		ask("who?");
		await screen.findByRole("alert");

		clerk.getToken.mockResolvedValue(null);
		await act(async () => ask("who?"));

		expect(screen.getByText("sign in form")).toBeDefined();
		expect(alertAnywhere()).toBeNull();
	});

	it("never brings back an API alert after a token failure", async () => {
		serve(rateLimited, answered);
		openDrawer(TOKEN_TIMEOUT_MS);
		ask("who?");
		await screen.findByRole("alert");

		clerk.getToken.mockRejectedValue(new ClerkOfflineError("offline"));
		await act(async () => ask("who?"));
		expect(screen.getByRole("alert").textContent).toBe(UNREACHABLE);

		const token = pendingToken();
		ask("who?");
		expect(alertAnywhere()).toBeNull();

		await act(async () => token.resolve("session-token"));
		await screen.findByText("Bruno leads.");
		expect(alertAnywhere()).toBeNull();
	});

	it("keeps a cut off answer and scrolls to the alert under it", async () => {
		// happy-dom has no layout, so the alert is what makes the answer area taller here.
		vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (
			this: HTMLElement,
		) {
			return this.querySelector('[role="alert"]') ? 500 : 100;
		});
		serve(async () => {
			let sent = false;
			return new Response(
				new ReadableStream({
					pull(controller) {
						if (sent) return controller.error(new TypeError("network error"));
						sent = true;
						controller.enqueue(new TextEncoder().encode("Bruno"));
					},
				}),
			);
		});
		openDrawer(TOKEN_TIMEOUT_MS);

		ask("who?");

		const alert = await screen.findByRole("alert");
		const answer = screen.getByText("Bruno");
		expect(answer.compareDocumentPosition(alert)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		await waitFor(() => expect(alert.parentElement?.scrollTop).toBe(500));
	});
});
