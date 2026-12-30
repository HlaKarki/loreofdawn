import { RANKS, type RankId } from "@repo/utils";
import { useNavigate } from "@tanstack/react-router";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

export function HeroRankSelector({ rank }: { rank: RankId }) {
	const navigate = useNavigate();

	return (
		<div className="flex items-center gap-2">
			<span className="text-sm text-muted-foreground">Rank:</span>
			<Select
				value={rank}
				onValueChange={(value) =>
					navigate({
						to: ".",
						search: (prev) => ({ ...prev, rank: value as RankId }),
						resetScroll: false,
					})
				}
			>
				<SelectTrigger
					aria-label="Rank"
					className="w-[120px] border-amber-500/30 bg-amber-500/5 font-medium"
				>
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{RANKS.map((option) => (
						<SelectItem key={option.id} value={option.id}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
