import { rankLabel, type RankId } from "@repo/utils";
import { cn } from "@/lib/utils";

export function NoRankStats({ rank, className }: { rank: RankId; className?: string }) {
	return (
		<p className={cn("text-sm", className)}>The stats for {rankLabel(rank)} rank are not in yet.</p>
	);
}
