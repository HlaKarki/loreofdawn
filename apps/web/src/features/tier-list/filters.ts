import { tidyLabel, toUrlName } from "@/lib/utils";

export type FilterOption = { value: string; label: string };

export type Filterable = { roles: string[]; lanes: string[] };

// The API mixes "Marksman" and "tank", so compare slugs and tidy the labels.
export const filterOptions = (titles: string[]): FilterOption[] =>
	[...new Map(titles.map((title) => [toUrlName(title), tidyLabel(title)]))]
		.map(([value, label]) => ({ value, label }))
		.sort((a, b) => a.label.localeCompare(b.label, "en-US"));

export const selectedFilter = (options: FilterOption[], param: unknown) => {
	const slug = toUrlName(String(param ?? ""));
	return options.find((option) => option.value === slug)?.value;
};

export const matchesFilters = ({ roles, lanes }: Filterable, role?: string, lane?: string) =>
	(!role || roles.some((title) => toUrlName(title) === role)) &&
	(!lane || lanes.some((title) => toUrlName(title) === lane));
