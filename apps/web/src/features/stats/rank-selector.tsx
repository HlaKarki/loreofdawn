import { useMatch, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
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

const DEFAULT_RANK: Rank = "glory";

export const rankSchemaFor = (fallback: Rank) =>
	z
		.string()
		.toLowerCase()
		.pipe(z.enum(["overall", "glory"]))
		.catch(fallback);

export const rankSchema = rankSchemaFor(DEFAULT_RANK);

const STORAGE_KEY = "stats-rank-preference";

export function RankSelector() {
	const navigate = useNavigate();
	const router = useRouter();
	const pagePath = useMatch({ strict: false, select: (match) => match.pathname });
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

	useEffect(() => {
		const restore = ({ pathname, search }: { pathname: string; search: string }) => {
			// A link away updates history while this page is still up, so only act on its own path.
			if (pathname !== pagePath || new URLSearchParams(search).has("rank")) return;
			const savedRank = localStorage.getItem(STORAGE_KEY);
			if (savedRank !== DEFAULT_RANK && RANK_OPTIONS.some((opt) => opt.value === savedRank)) {
				setRank(savedRank as Rank, true);
			}
		};

		restore(router.history.location);
		// A same page link does not remount this, so watch pushes, and leave Back and filter replaces alone.
		return router.history.subscribe(({ location, action }) => {
			if (action.type === "PUSH") restore(location);
		});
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
