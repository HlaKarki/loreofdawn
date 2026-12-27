// @vitest-environment happy-dom
import { ClerkOfflineError } from "@clerk/tanstack-react-start/errors";
import type { ApiErrorBody, UserCreditsResponse } from "@repo/database";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UNREACHABLE } from "@/lib/ask-failure";
import { resetDateLabel } from "@/lib/credits";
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
	credits_reset_at: new Date(2027, 0, 5, 12).getTime(),
};

const outOfCredits = {
	error: "Insufficient credits",
	code: "insufficient_credits",
	details: "You have no credits left.",
	resetAt: user.credits_reset_at,
} satisfies ApiErrorBody;

const refused = async () => Response.json(outOfCredits, { status: 402 });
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

function openDrawer() {
	const client = new QueryClient();
	const app = () => (
		<QueryClientProvider client={client}>
			<AiChat />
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
		openDrawer();
		await waitFor(() => expect(requests(CREDITS_URL)).toBe(1));

		ask("who?");

		expect((await screen.findByRole("alert")).textContent).toBe(
			`${outOfCredits.details} They refill on ${resetDateLabel(outOfCredits.resetAt)}.`,
		);
		await waitFor(() => expect(requests(CREDITS_URL)).toBe(2));
	});

	it("says the API could not be reached when the request fails", async () => {
		serve(unreachable);
		openDrawer();

		ask("who?");

		expect((await screen.findByRole("alert")).textContent).toBe(UNREACHABLE);
	});

	it("shows the answer and no alert", async () => {
		serve(answered);
		openDrawer();

		ask("who?");

		expect(await screen.findByText("Bruno leads.")).toBeDefined();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it.each(["", "   "])("does not send the question %j", async (question) => {
		const requests = serve();
		openDrawer();

		await act(async () => ask(question));

		expect(askButton().disabled).toBe(true);
		expect(requests(ASK_URL)).toBe(0);
	});

	it("names the send button and hides its icon from screen readers", () => {
		serve();
		openDrawer();

		const icon = askButton().querySelector("svg");

		expect(askButton().getAttribute("aria-label")).toBe("Ask");
		expect(icon?.getAttribute("aria-hidden")).toBe("true");
		expect(icon?.textContent).toBe("");
	});

	it("opens once a signed out visitor has signed in", () => {
		serve();
		clerk.isSignedIn = false;
		const session = openDrawer();
		expect(screen.getByText("sign in form")).toBeDefined();
		expect(screen.queryByRole("textbox")).toBeNull();

		session.setSignedIn(true);

		expect(screen.queryByText("sign in form")).toBeNull();
		expect(screen.getByRole("textbox")).toBeDefined();
	});

	it("asks for a new sign in when the session has ended, and sends nothing", async () => {
		clerk.getToken.mockResolvedValue(null);
		const requests = serve();
		const session = openDrawer();

		await act(async () => ask("who?"));

		expect(screen.getByText("sign in form")).toBeDefined();
		expect(requests(ASK_URL)).toBe(0);

		session.setSignedIn(false);
		session.setSignedIn(true);

		expect(screen.queryByText("sign in form")).toBeNull();
		expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("who?");
	});

	it("says the API could not be reached when the token cannot be fetched, and sends nothing", async () => {
		clerk.getToken.mockRejectedValue(new ClerkOfflineError("offline"));
		const requests = serve();
		openDrawer();

		ask("who?");

		expect((await screen.findByRole("alert")).textContent).toBe(UNREACHABLE);
		expect(requests(ASK_URL)).toBe(0);
	});

	it("drops the token alert when the next question is sent", async () => {
		clerk.getToken.mockRejectedValue(new ClerkOfflineError("offline"));
		serve(answered);
		openDrawer();
		ask("who?");
		await screen.findByRole("alert");

		clerk.getToken.mockResolvedValue("session-token");
		ask("who wins?");

		await screen.findByText("Bruno leads.");
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("drops the alert when the next question is sent", async () => {
		serve(refused, answered);
		openDrawer();
		ask("who?");
		await screen.findByRole("alert");

		ask("who?");

		await screen.findByText("Bruno leads.");
		expect(screen.queryByRole("alert")).toBeNull();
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
		openDrawer();

		ask("who?");

		const alert = await screen.findByRole("alert");
		const answer = screen.getByText("Bruno");
		expect(answer.compareDocumentPosition(alert)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		await waitFor(() => expect(alert.parentElement?.scrollTop).toBe(500));
	});
});
