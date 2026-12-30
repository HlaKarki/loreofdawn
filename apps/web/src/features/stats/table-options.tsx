import type { Table } from "@tanstack/react-table";
import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { DensityToggle, type TableDensity } from "./density-toggle";
import { FilterPresets, type FilterPreset } from "./filter-presets";
import { RatesFilter, type RateFilter, type RateFilterType } from "./rates-filter";
import type { StatsTableHero } from "./stats-table-hero";

const COLUMN_LABELS: Record<string, string> = {
	"meta.win_rate": "Win rate",
	"meta.ban_rate": "Ban rate",
	"meta.pick_rate": "Pick rate",
	role: "Role",
	lane: "Lane",
	difficulty: "Difficulty",
};

export function TableOptions({
	table,
	density,
	onDensityChange,
	currentFilters,
	onRatesChange,
	onLoadPreset,
	onResetColumns,
}: {
	table: Table<StatsTableHero>;
	density: TableDensity;
	onDensityChange: (density: TableDensity) => void;
	currentFilters: FilterPreset["filters"];
	onRatesChange: (filters: RateFilter[], edited: RateFilterType) => void;
	onLoadPreset: (preset: FilterPreset) => void;
	onResetColumns: () => void;
}) {
	const [open, setOpen] = useState(false);
	const rateCount = currentFilters.rateFilters.length;

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>
				<Button variant="outline" size="sm" className="h-10">
					<SlidersHorizontal className="h-4 w-4 sm:mr-2" />
					<span>Table options{rateCount > 0 && ` (${rateCount})`}</span>
				</Button>
			</DialogTrigger>
			<DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Table options</DialogTitle>
					<DialogDescription className="sr-only">
						Rate filters, columns, row spacing and saved presets.
					</DialogDescription>
				</DialogHeader>

				<RatesFilter filters={currentFilters.rateFilters} onChange={onRatesChange} />

				<fieldset>
					<legend className="mb-2 text-sm font-semibold">Columns</legend>
					<div className="grid grid-cols-2 gap-2">
						{table
							.getAllColumns()
							.filter((column) => column.getCanHide())
							.map((column) => (
								<label key={column.id} className="flex items-center gap-2 text-sm">
									<input
										type="checkbox"
										className="accent-primary"
										checked={column.getIsVisible()}
										onChange={(event) => column.toggleVisibility(event.target.checked)}
									/>
									{COLUMN_LABELS[column.id] ?? column.id}
								</label>
							))}
					</div>
					<Button variant="link" size="sm" className="mt-1 h-8 px-0" onClick={onResetColumns}>
						Reset columns
					</Button>
				</fieldset>

				<DensityToggle density={density} onDensityChange={onDensityChange} />

				<FilterPresets
					currentFilters={currentFilters}
					onLoadPreset={(preset) => {
						onLoadPreset(preset);
						setOpen(false);
					}}
				/>
			</DialogContent>
		</Dialog>
	);
}
