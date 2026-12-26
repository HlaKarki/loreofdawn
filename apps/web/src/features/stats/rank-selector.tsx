import { useNavigate, useSearch } from "@tanstack/react-router";
import { useCallback, useEffect } from "react";
import { z } from "zod";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

const RANK_OPTIONS = [
	{ value: "overall", label: "Overall" },
	{ value: "glory", label: "Glory" },
] as const;

type Rank = (typeof RANK_OPTIONS)[number]["value"];

const rankSchema = z.enum(["overall", "glory"]).catch("glory");

const STORAGE_KEY = "stats-rank-preference";

export function RankSelector() {
	const navigate = useNavigate();
	const search = useSearch({ strict: false }) as { rank?: string };
	const rank = rankSchema.parse(search.rank);

	const setRank = useCallback(
		(value: Rank, replace = false) => {
			navigate({
				to: ".",
				search: (prev) => ({ ...prev, rank: value }),
				resetScroll: false,
				replace,
			});
		},
		[navigate],
	);

	const pickRank = (value: Rank) => {
		localStorage.setItem(STORAGE_KEY, value);
		setRank(value);
	};

	// Restore on mount only, because a later rank change can come from a navigation that is leaving this page.
	useEffect(() => {
		if (new URLSearchParams(window.location.search).has("rank")) return;
		const savedRank = localStorage.getItem(STORAGE_KEY);
		if (savedRank !== rank && RANK_OPTIONS.some((opt) => opt.value === savedRank)) {
			setRank(savedRank as Rank, true);
		}
	}, []);

	return (
		<div className="flex items-center gap-2">
			<span className="text-sm text-muted-foreground">Rank:</span>
			<Select value={rank} onValueChange={(value) => pickRank(value as Rank)}>
				<SelectTrigger className="w-[120px] border-amber-500/30 bg-amber-500/5 font-medium">
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{RANK_OPTIONS.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
