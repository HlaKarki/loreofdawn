import { CircleDollarSign, Calendar } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { cn } from "@/lib/utils";
import { useUserDb } from "@/hooks/userUser.db";

export const UserCredits = () => {
	const { data: user, error } = useUserDb();

	if (error || !user) {
		return <></>;
	}

	const creditsUsed = user.credits_total - user.credits_remaining;
	const usagePercent = (creditsUsed / user.credits_total) * 100;
	const resetDate = new Date(user.credits_reset_at).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
	});

	return (
		<Popover>
			<PopoverTrigger asChild>
				<button
					className={cn(
						"group flex items-center gap-1.5 px-2 py-1 rounded-full transition-all",
						"hover:scale-105 active:scale-95",
						"bg-gradient-to-r from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-700",
						"border border-zinc-300 dark:border-zinc-600",
					)}
				>
					<span className="font-semibold text-sm tabular-nums text-zinc-700 dark:text-zinc-300">
						{user.credits_remaining}
					</span>
					<CircleDollarSign className="w-4 h-4 transition-transform group-hover:rotate-12 text-zinc-700 dark:text-zinc-300" />
				</button>
			</PopoverTrigger>
			<PopoverContent className="w-72 ml-2 p-0 overflow-hidden" sideOffset={8}>
				<div
					className={cn(
						"relative bg-gradient-to-br p-3 pb-4",
						"from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-700",
						"border-b border-zinc-300 dark:border-zinc-600",
					)}
				>
					<div className="space-y-0.5">
						<div className="flex items-baseline gap-1.5">
							<h3 className="text-2xl font-bold tabular-nums tracking-tight text-zinc-700 dark:text-zinc-300">
								{user.credits_remaining}
							</h3>
							<span className="text-muted-foreground text-sm">/ {user.credits_total}</span>
						</div>
						<span className="text-muted-foreground text-xs line-clamp-0">Available credits</span>
					</div>
				</div>

				<div className="p-3 bg-background">
					<div className="space-y-1.5">
						<div className="flex justify-between text-xs">
							<span className="text-muted-foreground">Usage</span>
							<span className="font-medium tabular-nums">
								{creditsUsed} <span className="text-muted-foreground font-normal">used</span>
							</span>
						</div>
						<div className="h-1.5 bg-muted rounded-full overflow-hidden">
							<div
								className={cn(
									"h-full bg-gradient-to-r transition-all duration-700 ease-out rounded-full",
									"from-zinc-400 to-zinc-500 dark:from-zinc-500 dark:to-zinc-400",
								)}
								style={{ width: `${usagePercent}%` }}
							/>
						</div>
						<div className="flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
							<Calendar className="w-3 h-3" />
							<span>Resets {resetDate}</span>
						</div>
					</div>
				</div>
			</PopoverContent>
		</Popover>
	);
};
