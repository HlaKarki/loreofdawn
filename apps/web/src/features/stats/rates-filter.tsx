import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const RATE_FIELDS = [
	{ type: "win_rate", label: "Win rate" },
	{ type: "ban_rate", label: "Ban rate" },
	{ type: "pick_rate", label: "Pick rate" },
] as const;

export type RateFilterType = (typeof RATE_FIELDS)[number]["type"];

export interface RateFilter {
	type: RateFilterType;
	label: string;
	min?: number;
	max?: number;
}

type Draft = { value: string; atLeast: boolean };

const draftOf = (filters: RateFilter[], type: RateFilterType): Draft => {
	const filter = filters.find((item) => item.type === type);
	const bound = filter?.min ?? filter?.max;
	// Trim the float noise, so 0.07 shows as 7 and not 7.000000000000001.
	const value = bound === undefined ? "" : String(Number((bound * 100).toFixed(4)));
	return { value, atLeast: filter?.min !== undefined };
};

const toFilter = (type: RateFilterType, { value, atLeast }: Draft): RateFilter[] => {
	const percent = Number(value);
	if (value === "" || Number.isNaN(percent)) return [];

	const label = `${atLeast ? "≥" : "≤"}${percent}%`;
	return [{ type, label, ...(atLeast ? { min: percent / 100 } : { max: percent / 100 }) }];
};

export function RatesFilter({
	filters,
	onChange,
}: {
	filters: RateFilter[];
	onChange: (filters: RateFilter[], edited: RateFilterType) => void;
}) {
	// Remounting reads the applied filters again, so the fields never disagree with the table.
	const [drafts, setDrafts] = useState(
		() =>
			Object.fromEntries(RATE_FIELDS.map(({ type }) => [type, draftOf(filters, type)])) as Record<
				RateFilterType,
				Draft
			>,
	);

	const update = (type: RateFilterType, draft: Draft) => {
		const next = { ...drafts, [type]: draft };
		setDrafts(next);
		onChange(
			RATE_FIELDS.flatMap((field) => toFilter(field.type, next[field.type])),
			type,
		);
	};

	return (
		<fieldset className="space-y-2">
			<legend className="mb-2 text-sm font-semibold">Filter by rates</legend>
			{RATE_FIELDS.map(({ type, label }) => {
				const draft = drafts[type];
				return (
					<div key={type} className="flex items-center gap-2">
						<label htmlFor={`${type}-input`} className="w-20 shrink-0 text-sm">
							{label}
						</label>
						<Button
							variant="outline"
							size="sm"
							className="h-9 w-24 shrink-0"
							aria-label={`${label}: ${draft.atLeast ? "at least" : "at most"}`}
							onClick={() => update(type, { ...draft, atLeast: !draft.atLeast })}
						>
							{draft.atLeast ? "at least" : "at most"}
						</Button>
						<Input
							id={`${type}-input`}
							type="number"
							inputMode="decimal"
							min="0"
							max="100"
							step="any"
							placeholder="%"
							value={draft.value}
							onChange={(event) => update(type, { ...draft, value: event.target.value })}
							className="h-9 min-w-0 flex-1"
						/>
					</div>
				);
			})}
		</fieldset>
	);
}
