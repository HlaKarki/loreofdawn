import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerFooter,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "./ui/drawer";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import React from "react";
import { Textarea } from "./ui/textarea";
import { ArrowUp, CircleAlert, Loader2, X } from "lucide-react";
import Markdown from "react-markdown";
import { SignIn, useAuth } from "@clerk/tanstack-react-start";
import { isUnauthenticatedError } from "@clerk/shared/error";
import { QUESTION_MAX_LENGTH } from "@repo/database";
import { useCompletion } from "@ai-sdk/react";
import { makeUrl } from "@/lib/utils.api";
import { askFailureMessage, UNREACHABLE } from "@/lib/ask-failure";
import { withTimeLimit } from "@/lib/time-limit";
import { useQueryClient } from "@tanstack/react-query";
import { QUERY_KEY_useUserDb } from "@/hooks/userUser.db";
import { UserCredits } from "./user-credits";
import { motion } from "motion/react";

type AskState =
	| { status: "idle" }
	| { status: "preparing" }
	| { status: "failed"; message: string };

export const AiChat = ({ tokenTimeoutMs }: { tokenTimeoutMs: number }) => {
	const { getToken, isSignedIn } = useAuth();
	const queryClient = useQueryClient();
	const [open, setOpen] = React.useState(false);
	const [showAuthModal, setShowAuthModal] = React.useState(false);
	const [askState, setAskState] = React.useState<AskState>({ status: "idle" });
	const refreshCredits = () => {
		queryClient.invalidateQueries({ queryKey: [QUERY_KEY_useUserDb] });
	};
	const { completion, input, handleInputChange, complete, isLoading } = useCompletion({
		api: makeUrl("/v1/ai/ask"),
		streamProtocol: "text",
		onFinish: refreshCredits,
		onError: (error) => {
			setAskState({ status: "failed", message: askFailureMessage(error) });
			refreshCredits();
		},
	});
	const busy = askState.status === "preparing" || isLoading;

	const [returnUrl, setReturnUrl] = React.useState("/");

	const askToSignIn = () => {
		setReturnUrl(window.location.href);
		setShowAuthModal(true);
	};

	const handleOpenChange = (nextOpen: boolean) => {
		if (nextOpen && !isSignedIn) {
			askToSignIn();
			return;
		}
		setOpen(nextOpen);
	};

	const handleAskQuestion = async () => {
		setAskState({ status: "preparing" });
		let token: string | null;
		try {
			// Clerk retries for minutes when its API is down, so the wait needs its own limit.
			token = await withTimeLimit(getToken(), tokenTimeoutMs);
		} catch (error) {
			// Clerk's rule decides whether the session is gone, so then only a new sign in helps.
			if (!isUnauthenticatedError(error)) {
				setAskState({ status: "failed", message: UNREACHABLE });
				return;
			}
			token = null;
		}
		setAskState({ status: "idle" });
		if (!token) {
			askToSignIn();
			return;
		}
		await complete(input, {
			headers: {
				Authorization: `Bearer ${token}`,
			},
			body: { question: input },
		});
	};

	// The dialog can open while Clerk still says signed in, so run this only when `isSignedIn` changes.
	React.useEffect(() => {
		setAskState((state) => (state.status === "failed" ? { status: "idle" } : state));
		if (isSignedIn && showAuthModal) {
			setShowAuthModal(false);
			setOpen(true);
		}
	}, [isSignedIn]);

	return (
		// On a phone the button sits in the header, left of the account and menu buttons, so it covers no content.
		<div className="fixed right-4 bottom-4 z-50 max-sm:top-3 max-sm:right-24 max-sm:bottom-auto">
			<Dialog open={showAuthModal} onOpenChange={setShowAuthModal}>
				<DialogContent className="sm:max-w-md p-0 border-none bg-transparent shadow-none">
					<DialogTitle className="sr-only">Sign in</DialogTitle>
					<SignIn routing="hash" fallbackRedirectUrl={returnUrl} signUpUrl="/sign-up" />
				</DialogContent>
			</Dialog>

			<Drawer open={open} onOpenChange={handleOpenChange}>
				<DrawerTrigger asChild>
					<div className="relative flex items-center justify-center group">
						<motion.span
							className="absolute h-[90px] w-[90px] rounded-full bg-primary/5 blur-xl max-sm:hidden"
							animate={{ scale: [1, 1.08, 1] }}
							transition={{
								duration: 3,
								repeat: Infinity,
								ease: "easeInOut",
							}}
						/>

						<motion.span
							className="absolute h-[65px] w-[65px] rounded-full border border-primary/30 max-sm:hidden"
							animate={{
								opacity: [0.3, 0.7, 0.3],
								scale: [1, 1.06, 1],
							}}
							transition={{
								duration: 2.2,
								repeat: Infinity,
								ease: "easeInOut",
							}}
						/>

						<motion.span
							className="absolute h-[75px] w-[75px] rounded-full border border-primary/20 max-sm:hidden"
							animate={{
								opacity: [0, 0.3, 0],
								scale: [1, 1.3],
							}}
							transition={{
								duration: 2.6,
								repeat: Infinity,
								ease: "easeOut",
							}}
						/>

						<Button
							type="button"
							className={cn(
								"relative size-[60px] rounded-full max-sm:h-10 max-sm:w-auto max-sm:px-3",
								"bg-background/60 text-primary border border-primary/20",
								"hover:bg-primary/20 hover:border-primary/30",
								"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
								"text-xs",
							)}
						>
							<div className="flex flex-col items-center gap-0.5 max-sm:flex-row max-sm:gap-1">
								<span>ASK</span>
								<span className="text-[10px] text-muted-foreground font-normal group-hover:text-primary max-sm:text-xs">
									DAWN
								</span>
							</div>
						</Button>
					</div>
				</DrawerTrigger>
				<DrawerContent className="max-w-3xl mx-auto flex flex-col">
					<DrawerHeader>
						<div className="relative flex items-center mb-1">
							<UserCredits />
							<DrawerTitle className="absolute left-1/2 -translate-x-1/2">
								Lore of Dawn Ai
							</DrawerTitle>
							<DrawerClose className="ml-auto" asChild>
								<Button variant={"secondary"} className="rounded-full w-8 h-8">
									<X />
								</Button>
							</DrawerClose>
						</div>
					</DrawerHeader>
					<AiMessages key={completion.length} aiResponse={completion} askState={askState} />
					<DrawerFooter>
						<div className="flex gap-3 items-center justify-center">
							<Textarea
								autoFocus={false}
								value={input}
								maxLength={QUESTION_MAX_LENGTH}
								placeholder="Which are the top 5 meta picks for assassin?"
								onChange={handleInputChange}
								disabled={busy}
								autoCorrect="off"
								autoComplete="off"
							/>
							<Button
								onClick={handleAskQuestion}
								type="submit"
								disabled={busy || !input.trim()}
								aria-busy={busy}
								aria-label="Ask"
								className="ml-auto rounded-full w-10 h-10"
							>
								{busy ? (
									<Loader2 aria-hidden="true" className="animate-spin" />
								) : (
									<ArrowUp aria-hidden="true" />
								)}
							</Button>
						</div>
					</DrawerFooter>
				</DrawerContent>
			</Drawer>
		</div>
	);
};

const AiMessages = ({ aiResponse, askState }: { aiResponse: string; askState: AskState }) => {
	const scrollRef = React.useRef<HTMLDivElement>(null);

	React.useEffect(() => {
		if (scrollRef.current) {
			scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
		}
	}, [aiResponse, askState]);

	return (
		<div
			ref={scrollRef}
			className="text-left px-4 pb-2 h-[40vh] overflow-y-auto [overflow-scrolling:touch]"
		>
			<div
				className={cn(
					"pr-4",
					"prose prose-sm max-w-none",
					"prose-headings:font-semibold prose-headings:text-foreground",
					"prose-p:text-muted-foreground prose-p:leading-relaxed",
					"prose-a:text-primary prose-a:underline",
					"prose-strong:text-foreground prose-strong:font-semibold",
					"prose-code:text-foreground prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:rounded",
					"prose-pre:bg-muted prose-pre:text-foreground",
					"prose-ul:text-muted-foreground prose-ol:text-muted-foreground",
					"prose-li:marker:text-muted-foreground",
				)}
			>
				<Markdown>{aiResponse}</Markdown>
			</div>
			{askState.status === "failed" && (
				<p role="alert" className="flex items-start gap-2 pr-4 text-sm text-destructive">
					<CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
					{askState.message}
				</p>
			)}
		</div>
	);
};
