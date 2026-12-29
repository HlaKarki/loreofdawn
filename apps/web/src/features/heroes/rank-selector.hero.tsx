import { RANKS, type RankId } from "@repo/utils";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function HeroRankSelector({ rank: currentRank }: { rank: RankId }) {
	const navigate = useNavigate();

	const handleRankChange = (rank: RankId) => {
		navigate({ to: ".", search: (prev) => ({ ...prev, rank }) });
	};

	return (
		<div className="mb-6 flex flex-wrap items-center gap-2">
			<span className="text-sm text-muted-foreground">Rank:</span>
			<div className="flex flex-wrap gap-1">
				{RANKS.map((rank) => (
					<Button
						key={rank.id}
						variant={currentRank === rank.id ? "default" : "outline"}
						size="sm"
						onClick={() => handleRankChange(rank.id)}
						className={
							currentRank === rank.id
								? "bg-amber-500 text-amber-950 hover:bg-amber-600"
								: "border-border/60"
						}
					>
						{rank.label}
					</Button>
				))}
			</div>
		</div>
	);
}
