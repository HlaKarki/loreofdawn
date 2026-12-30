import { useState, useMemo, useCallback, useEffect } from "react";
import {
	type ColumnFiltersState,
	type SortingState,
	type VisibilityState,
	flexRender,
	getCoreRowModel,
	getFilteredRowModel,
	getPaginationRowModel,
	getSortedRowModel,
	useReactTable,
} from "@tanstack/react-table";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Eye, Search, SlidersHorizontal } from "lucide-react";
import { cn, tidyLabel } from "@/lib/utils";
import { RatesFilter, type RateFilter } from "./rates-filter";
import { DensityToggle, type TableDensity, getDensityConfig } from "./density-toggle";
import { ExportCsv } from "./export-csv";
import { FilterPresets, type FilterPreset } from "./filter-presets";
import { createColumns } from "./columns";
import type { StatsTableHero } from "./stats-table-hero";

const COLUMN_VISIBILITY_KEY = "stats-column-visibility";

interface DataTableProps {
	data: StatsTableHero[];
	rank: string;
}

export function DataTable({ data, rank }: DataTableProps) {
	const [sorting, setSorting] = useState<SortingState>([
		{
			id: "meta.ban_rate",
			desc: true,
		},
	]);
	const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
	const [globalFilter, setGlobalFilter] = useState("");
	const [density, setDensity] = useState<TableDensity>("normal");
	const [rateFilters, setRateFilters] = useState<RateFilter[]>([]);
	const [selectedRole, setSelectedRole] = useState<string | undefined>(undefined);
	const [selectedLane, setSelectedLane] = useState<string | undefined>(undefined);
	const [isMobile, setIsMobile] = useState(false);

	const densityConfig = getDensityConfig(density);

	const columns = useMemo(
		() => createColumns(densityConfig, rank, isMobile),
		[densityConfig, rank, isMobile],
	);

	const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({ difficulty: false });
	const [visibilityReady, setVisibilityReady] = useState(false);
	const visibleColumnState = useMemo(
		() =>
			isMobile
				? {
						...columnVisibility,
						role: columnVisibility.role ?? false,
						lane: columnVisibility.lane ?? false,
					}
				: columnVisibility,
		[columnVisibility, isMobile],
	);

	useEffect(() => {
		const media = window.matchMedia("(max-width: 639px)");
		const updateViewport = () => setIsMobile(media.matches);
		updateViewport();
		media.addEventListener("change", updateViewport);
		return () => media.removeEventListener("change", updateViewport);
	}, []);

	useEffect(() => {
		try {
			const saved = window.localStorage.getItem(COLUMN_VISIBILITY_KEY);
			if (saved) setColumnVisibility(JSON.parse(saved) as VisibilityState);
		} catch {
			setColumnVisibility({ difficulty: false });
		}
		setVisibilityReady(true);
	}, []);

	useEffect(() => {
		if (!visibilityReady) return;
		try {
			window.localStorage.setItem(COLUMN_VISIBILITY_KEY, JSON.stringify(columnVisibility));
		} catch {
			return;
		}
	}, [columnVisibility, visibilityReady]);

	// The table re-renders whenever data changes identity, so memoise this or it loops forever.
	const filteredData = useMemo(() => {
		if (rateFilters.length === 0) return data;

		return data.filter((hero) => {
			if (!hero.meta) return false;

			return rateFilters.every((filter) => {
				const value = hero.meta![filter.type];

				if (filter.min !== undefined && value < filter.min) {
					return false;
				}

				if (filter.max !== undefined && value > filter.max) {
					return false;
				}

				return true;
			});
		});
	}, [data, rateFilters]);

	const table = useReactTable({
		data: filteredData,
		columns,
		getCoreRowModel: getCoreRowModel(),
		getPaginationRowModel: getPaginationRowModel(),
		getSortedRowModel: getSortedRowModel(),
		getFilteredRowModel: getFilteredRowModel(),
		onSortingChange: setSorting,
		onColumnFiltersChange: setColumnFilters,
		onGlobalFilterChange: setGlobalFilter,
		onColumnVisibilityChange: setColumnVisibility,
		state: {
			sorting,
			columnFilters,
			globalFilter,
			columnVisibility: visibleColumnState,
		},
		initialState: {
			pagination: {
				pageSize: 50,
			},
		},
	});

	const roles = useMemo(
		() => Array.from(new Set(data.map((h) => h.profile.roles[0]?.title).filter(Boolean))),
		[data],
	);
	const lanes = useMemo(
		() => Array.from(new Set(data.map((h) => h.profile.lanes[0]?.title).filter(Boolean))),
		[data],
	);

	const handleLoadPreset = useCallback(
		(preset: FilterPreset) => {
			if (preset.filters.role) {
				setSelectedRole(preset.filters.role);
				table.getColumn("role")?.setFilterValue([preset.filters.role]);
			} else {
				setSelectedRole(undefined);
				table.getColumn("role")?.setFilterValue(undefined);
			}

			if (preset.filters.lane) {
				setSelectedLane(preset.filters.lane);
				table.getColumn("lane")?.setFilterValue([preset.filters.lane]);
			} else {
				setSelectedLane(undefined);
				table.getColumn("lane")?.setFilterValue(undefined);
			}

			setRateFilters(preset.filters.rateFilters);

			setGlobalFilter(preset.filters.globalFilter);
		},
		[table],
	);
	const heroStickyLeft = table.getColumn("index")?.getIsVisible()
		? (table.getColumn("index")?.getSize() ?? 0)
		: 0;

	return (
		<div className="w-full max-w-full space-y-4 overflow-hidden">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
				<div className="relative w-full sm:max-w-sm">
					<Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						placeholder="Search heroes..."
						value={globalFilter ?? ""}
						onChange={(event) => setGlobalFilter(event.target.value)}
						className="pl-9"
					/>
				</div>

				<div className="flex flex-wrap gap-2 items-center">
					<Select
						value={selectedRole || "all"}
						onValueChange={(value) => {
							if (value === "all") {
								setSelectedRole(undefined);
								table.getColumn("role")?.setFilterValue(undefined);
							} else {
								setSelectedRole(value);
								table.getColumn("role")?.setFilterValue([value]);
							}
						}}
					>
						<SelectTrigger className="w-[120px] sm:w-[140px]">
							<SelectValue placeholder="All Roles" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">All Roles</SelectItem>
							{roles.map((role) => (
								<SelectItem key={role} value={role}>
									{tidyLabel(role)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>

					<Select
						value={selectedLane || "all"}
						onValueChange={(value) => {
							if (value === "all") {
								setSelectedLane(undefined);
								table.getColumn("lane")?.setFilterValue(undefined);
							} else {
								setSelectedLane(value);
								table.getColumn("lane")?.setFilterValue([value]);
							}
						}}
					>
						<SelectTrigger className="w-[120px] sm:w-[140px]">
							<SelectValue placeholder="All Lanes" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">All Lanes</SelectItem>
							{lanes.map((lane) => (
								<SelectItem key={lane} value={lane}>
									{tidyLabel(lane)}
								</SelectItem>
							))}
						</SelectContent>
					</Select>

					<ExportCsv
						data={table.getFilteredRowModel().rows.map((row) => row.original)}
						rank={rank}
					/>

					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant="outline" size="sm" className="h-9">
								<SlidersHorizontal className="h-4 w-4 sm:mr-2" />
								<span>Table options</span>
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="w-52">
							<DropdownMenuLabel>Table options</DropdownMenuLabel>
							<DropdownMenuSeparator />
							<DensityToggle density={density} onDensityChange={setDensity} />
							<DropdownMenuSeparator />
							<FilterPresets
								currentFilters={{
									role: selectedRole,
									lane: selectedLane,
									rateFilters,
									globalFilter,
								}}
								onLoadPreset={handleLoadPreset}
							/>
							<RatesFilter
								onFilterChange={setRateFilters}
								onSortChange={(columnId) => setSorting([{ id: columnId, desc: true }])}
							/>
							<DropdownMenuSub>
								<DropdownMenuSubTrigger>
									<Eye className="mr-2 h-4 w-4" />
									Columns
								</DropdownMenuSubTrigger>
								<DropdownMenuSubContent className="w-48">
									<DropdownMenuItem
										onSelect={() => {
											const allVisible = table
												.getAllColumns()
												.filter((c) => c.getCanHide())
												.every((c) => c.getIsVisible());
											table.getAllColumns().forEach((column) => {
												if (column.getCanHide()) column.toggleVisibility(!allVisible);
											});
										}}
									>
										Show{" "}
										{table
											.getAllColumns()
											.filter((c) => c.getCanHide())
											.every((c) => c.getIsVisible())
											? "fewer"
											: "all"}{" "}
										columns
									</DropdownMenuItem>
									<DropdownMenuSeparator />
									{table
										.getAllColumns()
										.filter((column) => column.getCanHide())
										.map((column) => (
											<DropdownMenuCheckboxItem
												key={column.id}
												className="capitalize"
												checked={column.getIsVisible()}
												onCheckedChange={(value) => column.toggleVisibility(!!value)}
											>
												{column.id.replace("meta.", "").replace("profile.", "")}
											</DropdownMenuCheckboxItem>
										))}
								</DropdownMenuSubContent>
							</DropdownMenuSub>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</div>

			<div className="w-full overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
				<div className="w-full overflow-x-auto overscroll-x-none">
					<Table className="table-fixed" style={{ width: "inherit" }}>
						<TableHeader>
							{table.getHeaderGroups().map((headerGroup) => (
								<TableRow key={headerGroup.id} className="hover:bg-transparent">
									{headerGroup.headers.map((header) => {
										const isIndex = header.column.id === "index";
										const isHeroName = header.column.id === "profile.name";
										return (
											<TableHead
												key={header.id}
												className={cn(
													"bg-muted font-semibold whitespace-nowrap",
													"h-fit p-0",
													// Sticky cells need a solid background, so scrolled content doesn't show through.
													isIndex && "sticky left-0 z-20",
													isHeroName && "sticky z-20",
												)}
												style={{
													...(isHeroName && { left: `${heroStickyLeft}px` }),
													...(header.column.columnDef.size && {
														width: `${header.getSize()}px`,
														maxWidth: `${header.getSize()}px`,
													}),
												}}
											>
												{header.isPlaceholder
													? null
													: flexRender(header.column.columnDef.header, header.getContext())}
											</TableHead>
										);
									})}
								</TableRow>
							))}
						</TableHeader>
						<TableBody>
							{table.getRowModel().rows?.length ? (
								table.getRowModel().rows.map((row) => (
									<TableRow
										key={row.id}
										className="bg-primary-foreground transition-colors hover:bg-muted/30"
									>
										{row.getVisibleCells().map((cell) => {
											const isIndex = cell.column.id === "index";
											const isHeroName = cell.column.id === "profile.name";
											return (
												<TableCell
													key={cell.id}
													className={cn(
														densityConfig.cell,
														"bg-inherit",
														isIndex && "sticky left-0 z-10",
														isHeroName && "sticky z-10",
													)}
													style={{
														...(isHeroName && { left: `${heroStickyLeft}px` }),
														...(cell.column.columnDef.size && {
															width: `${cell.column.getSize()}px`,
															maxWidth: `${cell.column.getSize()}px`,
														}),
													}}
												>
													{flexRender(cell.column.columnDef.cell, cell.getContext())}
												</TableCell>
											);
										})}
									</TableRow>
								))
							) : (
								<TableRow>
									<TableCell colSpan={columns.length} className="h-32 text-center">
										<div className="flex flex-col items-center gap-2 text-muted-foreground">
											<Search className="h-8 w-8 opacity-20" />
											<p className="text-sm">No heroes found</p>
										</div>
									</TableCell>
								</TableRow>
							)}
						</TableBody>
					</Table>
				</div>
			</div>

			<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
					<div className="text-sm text-muted-foreground">
						{(() => {
							const { pageIndex, pageSize } = table.getState().pagination;
							const totalRows = table.getFilteredRowModel().rows.length;
							const startRow = totalRows === 0 ? 0 : pageIndex * pageSize + 1;
							const endRow = Math.min((pageIndex + 1) * pageSize, totalRows);

							return (
								<>
									Showing{" "}
									<span className="font-medium text-foreground">
										{startRow}-{endRow}
									</span>{" "}
									of <span className="font-medium text-foreground">{totalRows}</span> heroes
								</>
							);
						})()}
					</div>
					<div className="flex items-center gap-2">
						<span className="text-sm text-muted-foreground">Show</span>
						<Select
							value={String(table.getState().pagination.pageSize)}
							onValueChange={(value) => {
								table.setPageSize(Number(value));
							}}
						>
							<SelectTrigger className="h-9 w-[70px]">
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="10">10</SelectItem>
								<SelectItem value="25">25</SelectItem>
								<SelectItem value="50">50</SelectItem>
								<SelectItem value="100">100</SelectItem>
								<SelectItem value={String(data.length)}>All</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</div>
				<div className="flex items-center gap-2">
					<Button
						variant="outline"
						size="sm"
						onClick={() => table.previousPage()}
						disabled={!table.getCanPreviousPage()}
					>
						Previous
					</Button>
					<div className="flex items-center gap-1 text-sm">
						<span className="text-muted-foreground">Page</span>
						<span className="font-medium">{table.getState().pagination.pageIndex + 1}</span>
						<span className="text-muted-foreground">of</span>
						<span className="font-medium">{table.getPageCount()}</span>
					</div>
					<Button
						variant="outline"
						size="sm"
						onClick={() => table.nextPage()}
						disabled={!table.getCanNextPage()}
					>
						Next
					</Button>
				</div>
			</div>
		</div>
	);
}
