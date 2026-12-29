import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FilterOption } from "./filters";

type FilterChipsProps = {
	param: "role" | "lane";
	allLabel: string;
	options: FilterOption[];
	selected?: string;
	rank: string;
};

export function FilterChips({ param, allLabel, options, selected, rank }: FilterChipsProps) {
	return (
		<ul aria-label={`Filter by ${param}`} className="flex flex-wrap gap-1.5">
			{[{ value: undefined, label: allLabel }, ...options].map(({ value, label }) => {
				const isSelected = value === selected;
				return (
					<li key={label}>
						<Button
							asChild
							variant="secondary"
							className={cn(
								"h-10 px-3",
								isSelected && "bg-brand text-brand-foreground hover:bg-brand/90",
							)}
						>
							{/* The rank goes along so a filter tap cannot swap in the saved one. */}
							<Link
								to="/tier-list"
								search={(previous) => ({ ...previous, rank, [param]: value })}
								replace
								resetScroll={false}
								activeOptions={{ exact: true, explicitUndefined: true }}
								aria-current={isSelected ? "true" : undefined}
							>
								{label}
							</Link>
						</Button>
					</li>
				);
			})}
		</ul>
	);
}
