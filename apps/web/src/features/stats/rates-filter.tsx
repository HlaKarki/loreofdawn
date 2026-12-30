import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";

type RateFilterType = "win_rate" | "pick_rate" | "ban_rate";

type RateOperator = "lte" | "gte";

export interface RateFilter {
	type: RateFilterType;
	label: string;
	min?: number;
	max?: number;
}

interface RatesFilterProps {
	onFilterChange: (filters: RateFilter[]) => void;
	onSortChange?: (columnId: string) => void;
}

export function RatesFilter({ onFilterChange, onSortChange }: RatesFilterProps) {
	const [inputValues, setInputValues] = useState<{
		win_rate: string;
		ban_rate: string;
		pick_rate: string;
	}>({
		win_rate: "",
		ban_rate: "",
		pick_rate: "",
	});

	const [activeValues, setActiveValues] = useState<{
		win_rate: string;
		ban_rate: string;
		pick_rate: string;
	}>({
		win_rate: "",
		ban_rate: "",
		pick_rate: "",
	});

	const [operators, setOperators] = useState<{
		win_rate: RateOperator;
		ban_rate: RateOperator;
		pick_rate: RateOperator;
	}>({
		win_rate: "lte",
		ban_rate: "lte",
		pick_rate: "lte",
	});

	const [activeOperators, setActiveOperators] = useState<{
		win_rate: RateOperator;
		ban_rate: RateOperator;
		pick_rate: RateOperator;
	}>({
		win_rate: "lte",
		ban_rate: "lte",
		pick_rate: "lte",
	});

	const handleInputChange = (type: RateFilterType, value: string) => {
		if (value !== "" && !/^\d*\.?\d*$/.test(value)) {
			return;
		}

		setInputValues({ ...inputValues, [type]: value });
	};

	const toggleOperator = (type: RateFilterType) => {
		setOperators({
			...operators,
			[type]: operators[type] === "lte" ? "gte" : "lte",
		});
	};

	const handleSetFilter = (type: RateFilterType) => {
		const value = inputValues[type];

		const newActiveValues = { ...activeValues, [type]: value };
		const newActiveOperators = { ...activeOperators, [type]: operators[type] };
		setActiveValues(newActiveValues);
		setActiveOperators(newActiveOperators);

		const filters: RateFilter[] = [];

		Object.entries(newActiveValues).forEach(([rateType, val]) => {
			if (val !== "" && !isNaN(Number(val))) {
				const numValue = Number(val);
				const decimalValue = numValue > 1 ? numValue / 100 : numValue;
				const operator = newActiveOperators[rateType as RateFilterType];
				const operatorSymbol = operator === "lte" ? "≤" : "≥";

				filters.push({
					type: rateType as RateFilterType,
					label: `${operatorSymbol}${numValue}%`,
					...(operator === "lte" ? { max: decimalValue } : { min: decimalValue }),
				});
			}
		});

		onFilterChange(filters);

		if (filters.length > 0 && onSortChange) {
			const sortColumn = `meta.${filters[0].type}`;
			onSortChange(sortColumn);
		}
	};

	const handleClearFilter = (type: RateFilterType) => {
		setInputValues({ ...inputValues, [type]: "" });
		setActiveValues({ ...activeValues, [type]: "" });
		setOperators({ ...operators, [type]: "lte" });
		setActiveOperators({ ...activeOperators, [type]: "lte" });

		const newActiveValues = { ...activeValues, [type]: "" };
		const filters: RateFilter[] = [];

		Object.entries(newActiveValues).forEach(([rateType, val]) => {
			if (val !== "" && !isNaN(Number(val))) {
				const numValue = Number(val);
				const decimalValue = numValue > 1 ? numValue / 100 : numValue;
				const operator = activeOperators[rateType as RateFilterType];
				const operatorSymbol = operator === "lte" ? "≤" : "≥";

				filters.push({
					type: rateType as RateFilterType,
					label: `${operatorSymbol}${numValue}%`,
					...(operator === "lte" ? { max: decimalValue } : { min: decimalValue }),
				});
			}
		});

		onFilterChange(filters);
	};

	const activeFilterCount = Object.values(activeValues).filter((v) => v !== "").length;

	return (
		<DropdownMenuSub>
			<DropdownMenuSubTrigger>
				Rates{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
			</DropdownMenuSubTrigger>
			<DropdownMenuSubContent className="max-h-[min(80vh,36rem)] w-[320px] overflow-y-auto">
				<DropdownMenuLabel className="text-sm">Filter by Rates</DropdownMenuLabel>
				<DropdownMenuSeparator />

				<div className="p-4 space-y-4">
					<div className="space-y-2">
						<label htmlFor="win-rate-input" className="text-xs font-semibold text-foreground">
							Win Rate (%)
						</label>
						<div className="flex gap-2">
							<Input
								id="win-rate-input"
								type="number"
								inputMode="decimal"
								placeholder="e.g., 52 or 0.52"
								value={inputValues.win_rate}
								onChange={(e) => handleInputChange("win_rate", e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										handleSetFilter("win_rate");
									}
								}}
								className="h-9 flex-1"
								step="0.01"
								min="0"
								max="100"
							/>
							<Button
								variant="outline"
								size="sm"
								onClick={() => toggleOperator("win_rate")}
								className="h-9 w-12 px-0 font-mono text-base"
								title={
									operators.win_rate === "lte" ? "Less than or equal" : "Greater than or equal"
								}
							>
								{operators.win_rate === "lte" ? "≤" : "≥"}
							</Button>
							<Button
								size="sm"
								onClick={() => handleSetFilter("win_rate")}
								disabled={
									inputValues.win_rate === "" ||
									(inputValues.win_rate === activeValues.win_rate &&
										operators.win_rate === activeOperators.win_rate)
								}
								className="h-9 px-3"
							>
								Set
							</Button>
							{activeValues.win_rate !== "" && (
								<Button
									variant="outline"
									size="sm"
									onClick={() => handleClearFilter("win_rate")}
									className="h-9 px-3"
								>
									Clear
								</Button>
							)}
						</div>
						<p className="text-xs text-muted-foreground">
							Show heroes with {operators.win_rate === "lte" ? "≤" : "≥"} this win rate
						</p>
					</div>

					<DropdownMenuSeparator />

					<div className="space-y-2">
						<label htmlFor="ban-rate-input" className="text-xs font-semibold text-foreground">
							Ban Rate (%)
						</label>
						<div className="flex gap-2">
							<Input
								id="ban-rate-input"
								type="number"
								inputMode="decimal"
								placeholder="e.g., 10 or 0.10"
								value={inputValues.ban_rate}
								onChange={(e) => handleInputChange("ban_rate", e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										handleSetFilter("ban_rate");
									}
								}}
								className="h-9 flex-1"
								step="0.01"
								min="0"
								max="100"
							/>
							<Button
								variant="outline"
								size="sm"
								onClick={() => toggleOperator("ban_rate")}
								className="h-9 w-12 px-0 font-mono text-base"
								title={
									operators.ban_rate === "lte" ? "Less than or equal" : "Greater than or equal"
								}
							>
								{operators.ban_rate === "lte" ? "≤" : "≥"}
							</Button>
							<Button
								size="sm"
								onClick={() => handleSetFilter("ban_rate")}
								disabled={
									inputValues.ban_rate === "" ||
									(inputValues.ban_rate === activeValues.ban_rate &&
										operators.ban_rate === activeOperators.ban_rate)
								}
								className="h-9 px-3"
							>
								Set
							</Button>
							{activeValues.ban_rate !== "" && (
								<Button
									variant="outline"
									size="sm"
									onClick={() => handleClearFilter("ban_rate")}
									className="h-9 px-3"
								>
									Clear
								</Button>
							)}
						</div>
						<p className="text-xs text-muted-foreground">
							Show heroes with {operators.ban_rate === "lte" ? "≤" : "≥"} this ban rate
						</p>
					</div>

					<DropdownMenuSeparator />

					<div className="space-y-2">
						<label htmlFor="pick-rate-input" className="text-xs font-semibold text-foreground">
							Pick Rate (%)
						</label>
						<div className="flex gap-2">
							<Input
								id="pick-rate-input"
								type="number"
								inputMode="decimal"
								placeholder="e.g., 5 or 0.05"
								value={inputValues.pick_rate}
								onChange={(e) => handleInputChange("pick_rate", e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										handleSetFilter("pick_rate");
									}
								}}
								className="h-9 flex-1"
								step="0.01"
								min="0"
								max="100"
							/>
							<Button
								variant="outline"
								size="sm"
								onClick={() => toggleOperator("pick_rate")}
								className="h-9 w-12 px-0 font-mono text-base"
								title={
									operators.pick_rate === "lte" ? "Less than or equal" : "Greater than or equal"
								}
							>
								{operators.pick_rate === "lte" ? "≤" : "≥"}
							</Button>
							<Button
								size="sm"
								onClick={() => handleSetFilter("pick_rate")}
								disabled={
									inputValues.pick_rate === "" ||
									(inputValues.pick_rate === activeValues.pick_rate &&
										operators.pick_rate === activeOperators.pick_rate)
								}
								className="h-9 px-3"
							>
								Set
							</Button>
							{activeValues.pick_rate !== "" && (
								<Button
									variant="outline"
									size="sm"
									onClick={() => handleClearFilter("pick_rate")}
									className="h-9 px-3"
								>
									Clear
								</Button>
							)}
						</div>
						<p className="text-xs text-muted-foreground">
							Show heroes with {operators.pick_rate === "lte" ? "≤" : "≥"} this pick rate
						</p>
					</div>
				</div>
			</DropdownMenuSubContent>
		</DropdownMenuSub>
	);
}
