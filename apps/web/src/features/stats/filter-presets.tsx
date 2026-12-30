import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2 } from "lucide-react";
import type { RateFilter } from "./rates-filter";

export interface FilterPreset {
	id: string;
	name: string;
	filters: {
		role?: string;
		lane?: string;
		rateFilters: RateFilter[];
		globalFilter: string;
	};
	createdAt: string;
}

interface FilterPresetsProps {
	currentFilters: {
		role?: string;
		lane?: string;
		rateFilters: RateFilter[];
		globalFilter: string;
	};
	onLoadPreset: (preset: FilterPreset) => void;
}

const STORAGE_KEY = "stats-filter-presets";

export function FilterPresets({ currentFilters, onLoadPreset }: FilterPresetsProps) {
	const [presets, setPresets] = useState<FilterPreset[]>([]);
	const [presetName, setPresetName] = useState("");

	useEffect(() => {
		if (typeof window !== "undefined") {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved) {
				try {
					setPresets(JSON.parse(saved));
				} catch (e) {
					console.error("Failed to parse saved presets:", e);
				}
			}
		}
	}, []);

	const saveToStorage = (newPresets: FilterPreset[]) => {
		if (typeof window !== "undefined") {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(newPresets));
			setPresets(newPresets);
		}
	};

	const handleSavePreset = () => {
		if (!presetName.trim()) return;

		const newPreset: FilterPreset = {
			id: Date.now().toString(),
			name: presetName.trim(),
			filters: currentFilters,
			createdAt: new Date().toISOString(),
		};

		const newPresets = [...presets, newPreset];
		saveToStorage(newPresets);
		setPresetName("");
	};

	const handleDeletePreset = (id: string) => {
		const newPresets = presets.filter((p) => p.id !== id);
		saveToStorage(newPresets);
	};

	const hasActiveFilters =
		currentFilters.role ||
		currentFilters.lane ||
		currentFilters.rateFilters.length > 0 ||
		currentFilters.globalFilter;

	return (
		<fieldset className="space-y-2">
			<legend className="mb-2 text-sm font-semibold">Saved presets</legend>
			{presets.length > 0 && (
				<ul className="divide-y border-y">
					{presets.map((preset) => (
						<li key={preset.id} className="flex items-center gap-2">
							<button
								type="button"
								onClick={() => onLoadPreset(preset)}
								className="min-w-0 flex-1 truncate py-2 text-left text-sm hover:underline"
							>
								{preset.name}
							</button>
							<Button
								variant="ghost"
								size="sm"
								className="h-8 w-8 p-0"
								aria-label={`Delete preset ${preset.name}`}
								onClick={() => handleDeletePreset(preset.id)}
							>
								<Trash2 className="h-3.5 w-3.5 text-destructive" />
							</Button>
						</li>
					))}
				</ul>
			)}
			<form
				className="flex gap-2"
				onSubmit={(event) => {
					event.preventDefault();
					if (hasActiveFilters) handleSavePreset();
				}}
			>
				<Input
					aria-label="Preset name"
					placeholder="Name these filters"
					value={presetName}
					onChange={(event) => setPresetName(event.target.value)}
					className="h-9 min-w-0 flex-1"
				/>
				<Button
					type="submit"
					size="sm"
					className="h-9"
					disabled={!hasActiveFilters || !presetName.trim()}
				>
					Save
				</Button>
			</form>
			{!hasActiveFilters && (
				<p className="text-xs text-muted-foreground">Set a filter or a search to save it.</p>
			)}
		</fieldset>
	);
}
