import { Link } from "@tanstack/react-router";
import { type ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Img } from "@/components/img";
import { cn, tidyLabel } from "@/lib/utils";
import { resolveImageSrc } from "@/lib/images";
import { getLaneIcon, getRoleIcon } from "@/lib/get-game-assets";
import {
	TABLE_CONFIG,
	formatPercentage,
	getDifficultyColor,
	getWinRateColor,
} from "./table-styles";
import type { StatsTableHero } from "./stats-table-hero";

type DensityConfig = {
	cell: string;
	header: string;
	showHeroImage: boolean;
	heroImageSize: number;
	showRoleLaneIcons: boolean;
	fontSize: {
		header: string;
		heroName: string;
		cellDefault: string;
		cellEmphasis: string;
		cellMuted: string;
	};
	iconSize: string;
};

const SortableHeader = ({
	column,
	children,
	densityConfig,
	ariaLabel,
	mobileLabel,
}: {
	column: { getIsSorted: () => false | "asc" | "desc"; toggleSorting: (desc?: boolean) => void };
	children: React.ReactNode;
	densityConfig: DensityConfig;
	ariaLabel?: string;
	mobileLabel?: string;
}) => {
	const isSorted = column.getIsSorted();

	return (
		<button
			type="button"
			aria-label={ariaLabel}
			className={cn(
				"relative flex w-full items-center justify-center gap-1 text-center font-semibold hover:text-foreground sm:gap-2",
				densityConfig.header,
				densityConfig.fontSize.header,
				isSorted && "text-primary",
			)}
			onClick={() => column.toggleSorting(isSorted === "asc")}
		>
			<span>
				{mobileLabel ? (
					<>
						<span className="sm:hidden">{mobileLabel}</span>
						<span className="hidden sm:inline">{children}</span>
					</>
				) : (
					children
				)}
			</span>
			{isSorted === "asc" ? (
				<ArrowUp className="h-3.5 w-3.5 shrink-0 text-primary sm:absolute sm:right-1" />
			) : isSorted === "desc" ? (
				<ArrowDown className="h-3.5 w-3.5 shrink-0 text-primary sm:absolute sm:right-1" />
			) : null}
		</button>
	);
};

const INDEX_SIZE = 32;
const HERO_SIZE = 124;
const RATES_SIZE = 66;
const MOBILE_INDEX_SIZE = 26;
const MOBILE_HERO_SIZE = 112;
const MOBILE_RATES_SIZE = 52;
const MOBILE_GUTTER_SIZE = 64;

export const createColumns = (
	densityConfig: DensityConfig,
	rank: string,
	isMobile = false,
): ColumnDef<StatsTableHero>[] => [
	{
		id: "index",
		header: () => <div className={cn("text-center font-semibold", densityConfig.header)}>#</div>,
		cell: ({ row, table }) => {
			const index = table.getRowModel().rows.findIndex((item) => item.id === row.id) + 1;
			return (
				<div className={cn("text-center font-medium", densityConfig.fontSize.cellMuted)}>
					{index}
				</div>
			);
		},
		enableSorting: false,
		enableHiding: false,
		size: isMobile ? MOBILE_INDEX_SIZE : INDEX_SIZE,
	},
	{
		id: "profile.name",
		accessorKey: "profile.name",
		header: () => <div className={cn("text-center font-semibold", densityConfig.header)}>Hero</div>,
		cell: ({ row }) => {
			const hero = row.original.profile;
			const imageSize = isMobile
				? 24
				: densityConfig.showHeroImage
					? densityConfig.heroImageSize
					: 28;

			return (
				<Link
					to="/heroes/$hero"
					params={{ hero: hero.url_name }}
					search={{ rank }}
					className="group flex min-w-0 items-center gap-2 py-1 transition-opacity hover:opacity-80"
				>
					<div
						className="relative shrink-0 overflow-hidden rounded-full ring-2 ring-transparent transition-all group-hover:ring-primary/50"
						style={{ width: imageSize, height: imageSize }}
					>
						<Img
							src={resolveImageSrc(
								hero.images.squarehead,
								hero.images.squarehead_big,
								hero.images.head,
								hero.images.head_big,
							)}
							alt={hero.name}
							className="absolute inset-0 h-full w-full object-cover"
							sizes={`${imageSize}px`}
						/>
					</div>
					<span
						className={cn(
							densityConfig.fontSize.heroName,
							"truncate font-semibold transition-colors group-hover:text-primary",
						)}
					>
						{tidyLabel(hero.name)}
					</span>
				</Link>
			);
		},
		size: isMobile ? MOBILE_HERO_SIZE : HERO_SIZE,
	},
	{
		id: "meta.win_rate",
		accessorKey: "meta.win_rate",
		header: ({ column }) => (
			<SortableHeader
				column={column}
				densityConfig={densityConfig}
				ariaLabel="Win Rate"
				mobileLabel="Win"
			>
				Win Rate
			</SortableHeader>
		),
		cell: ({ row }) => (
			<div
				className={cn(
					densityConfig.fontSize.cellEmphasis,
					TABLE_CONFIG.alignment.winRate,
					getWinRateColor(row.original.meta.win_rate),
				)}
			>
				{formatPercentage(row.original.meta.win_rate)}
			</div>
		),
		size: isMobile ? MOBILE_RATES_SIZE : RATES_SIZE,
	},
	{
		id: "meta.ban_rate",
		accessorKey: "meta.ban_rate",
		header: ({ column }) => (
			<SortableHeader
				column={column}
				densityConfig={densityConfig}
				ariaLabel="Ban Rate"
				mobileLabel="Ban"
			>
				Ban Rate
			</SortableHeader>
		),
		cell: ({ row }) => (
			<div
				className={cn(
					densityConfig.fontSize.cellEmphasis,
					TABLE_CONFIG.alignment.banRate,
					TABLE_CONFIG.colors.banRate,
				)}
			>
				{formatPercentage(row.original.meta.ban_rate)}
			</div>
		),
		size: isMobile ? MOBILE_RATES_SIZE : RATES_SIZE,
	},
	{
		id: "meta.pick_rate",
		accessorKey: "meta.pick_rate",
		header: ({ column }) => (
			<SortableHeader
				column={column}
				densityConfig={densityConfig}
				ariaLabel="Pick Rate"
				mobileLabel="Pick"
			>
				Pick Rate
			</SortableHeader>
		),
		cell: ({ row }) => (
			<div
				className={cn(
					densityConfig.fontSize.cellEmphasis,
					TABLE_CONFIG.alignment.pickRate,
					TABLE_CONFIG.colors.pickRate,
				)}
			>
				{formatPercentage(row.original.meta.pick_rate)}
			</div>
		),
		size: isMobile ? MOBILE_RATES_SIZE : RATES_SIZE,
	},
	...(isMobile
		? [
				{
					id: "mobile-gutter",
					header: () => null,
					cell: () => null,
					size: MOBILE_GUTTER_SIZE,
					enableHiding: false,
					enableSorting: false,
				},
			]
		: []),
	{
		id: "role",
		accessorFn: (row) => row.profile.roles[0]?.title || "Unknown",
		header: ({ column }) => (
			<SortableHeader column={column} densityConfig={densityConfig}>
				Role
			</SortableHeader>
		),
		cell: ({ row }) => {
			const role = row.original.profile.roles[0]?.title || "Unknown";
			return densityConfig.showRoleLaneIcons ? (
				<div className="flex flex-col items-center gap-1 py-1">
					<Img
						src={getRoleIcon(role)}
						alt=""
						className={cn(densityConfig.iconSize, "object-contain")}
						sizes="28px"
					/>
					<span className={cn(densityConfig.fontSize.cellMuted, "text-center")}>
						{tidyLabel(role)}
					</span>
				</div>
			) : (
				<div className={cn(densityConfig.fontSize.cellMuted, "text-center")}>{tidyLabel(role)}</div>
			);
		},
		filterFn: (row, id, value) => value.includes(row.getValue(id)),
		size: isMobile ? MOBILE_RATES_SIZE : RATES_SIZE,
	},
	{
		id: "lane",
		accessorFn: (row) => row.profile.lanes[0]?.title || "Unknown",
		header: ({ column }) => (
			<SortableHeader column={column} densityConfig={densityConfig}>
				Lane
			</SortableHeader>
		),
		cell: ({ row }) => {
			const lane = row.original.profile.lanes[0]?.title || "Unknown";
			return densityConfig.showRoleLaneIcons ? (
				<div className="flex flex-col items-center gap-1 py-1">
					<Img
						src={getLaneIcon(lane)}
						alt=""
						className={cn(densityConfig.iconSize, "object-contain")}
						sizes="28px"
					/>
					<span className={cn(densityConfig.fontSize.cellMuted, "text-center")}>
						{tidyLabel(lane)}
					</span>
				</div>
			) : (
				<div className={cn(densityConfig.fontSize.cellMuted, "text-center")}>{tidyLabel(lane)}</div>
			);
		},
		filterFn: (row, id, value) => value.includes(row.getValue(id)),
		size: isMobile ? MOBILE_RATES_SIZE : RATES_SIZE,
	},
	{
		id: "difficulty",
		accessorFn: (row) => Number.parseInt(row.profile.difficulty || "0", 10),
		header: ({ column }) => (
			<SortableHeader column={column} densityConfig={densityConfig}>
				Difficulty
			</SortableHeader>
		),
		cell: ({ row }) => {
			const difficulty = Number.parseInt(row.original.profile.difficulty || "0", 10);
			return (
				<div
					className={cn(
						densityConfig.fontSize.cellDefault,
						TABLE_CONFIG.alignment.difficulty,
						getDifficultyColor(difficulty),
						"font-medium",
					)}
				>
					{difficulty}/100
				</div>
			);
		},
		size: isMobile ? MOBILE_RATES_SIZE : RATES_SIZE,
	},
];
