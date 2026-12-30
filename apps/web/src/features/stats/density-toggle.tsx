const DENSITIES = [
	{ value: "compact", label: "Compact" },
	{ value: "normal", label: "Normal" },
	{ value: "comfortable", label: "Comfortable" },
] as const;

export type TableDensity = (typeof DENSITIES)[number]["value"];

interface DensityToggleProps {
	density: TableDensity;
	onDensityChange: (density: TableDensity) => void;
}

export function DensityToggle({ density, onDensityChange }: DensityToggleProps) {
	return (
		<fieldset>
			<legend className="mb-2 text-sm font-semibold">Row spacing</legend>
			<div className="flex flex-wrap gap-x-4 gap-y-2">
				{DENSITIES.map(({ value, label }) => (
					<label key={value} className="flex items-center gap-2 text-sm">
						<input
							type="radio"
							name="table-density"
							className="accent-primary"
							checked={density === value}
							onChange={() => onDensityChange(value)}
						/>
						{label}
					</label>
				))}
			</div>
		</fieldset>
	);
}

export function getDensityConfig(density: TableDensity) {
	switch (density) {
		case "compact":
			return {
				cell: "px-1 py-0.5 sm:px-2",
				header: "px-1 py-1 sm:px-2",
				showHeroImage: true,
				heroImageSize: 28,
				showRoleLaneIcons: false,
				fontSize: {
					header: "text-[10px] sm:text-xs",
					cellDefault: "text-[10px] sm:text-xs",
					cellEmphasis: "text-[10px] sm:text-xs font-semibold",
					cellMuted: "text-[10px] sm:text-xs text-muted-foreground",
					heroName: "text-[10px] sm:text-xs",
				},
				iconSize: "h-4 w-4",
			};
		case "comfortable":
			return {
				cell: "px-2 py-2 sm:px-4",
				header: "px-2 py-3 sm:px-4",
				showHeroImage: true,
				heroImageSize: 56,
				showRoleLaneIcons: true,
				fontSize: {
					header: "text-sm sm:text-base",
					cellDefault: "text-sm sm:text-base",
					cellEmphasis: "text-sm sm:text-base font-semibold",
					cellMuted: "text-sm sm:text-base text-muted-foreground",
					heroName: "text-sm sm:text-base",
				},
				iconSize: "h-7 w-7",
			};
		default:
			return {
				cell: "px-1 py-1 sm:px-3",
				header: "px-1 py-2 sm:px-3",
				showHeroImage: true,
				heroImageSize: 36,
				showRoleLaneIcons: false,
				fontSize: {
					header: "text-xs sm:text-sm",
					cellDefault: "text-xs sm:text-sm",
					cellEmphasis: "text-xs sm:text-sm font-semibold",
					cellMuted: "text-xs sm:text-sm text-muted-foreground",
					heroName: "text-xs sm:text-sm",
				},
				iconSize: "h-6 w-6",
			};
	}
}
