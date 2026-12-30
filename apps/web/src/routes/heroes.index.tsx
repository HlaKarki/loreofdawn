import { Link, createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { z } from "zod";
import type { ConsolidatedHeroOptional } from "@repo/database";
import { DEFAULT_RANK } from "@repo/utils";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ALL_HEROES_LIMIT, makeUrl } from "@/lib/utils.api";
import { tidyLabel } from "@/lib/utils";
import { resolveImageSrc } from "@/lib/images";
import { Search, SlidersHorizontal, ArrowUpDown, Loader2 } from "lucide-react";

const ROLES = ["All", "Tank", "Fighter", "Assassin", "Mage", "Marksman", "Support"] as const;
type Role = (typeof ROLES)[number];

const SORT_OPTIONS = [
	{ value: "name", label: "Name" },
	{ value: "win_rate", label: "Win Rate" },
	{ value: "pick_rate", label: "Pick Rate" },
	{ value: "ban_rate", label: "Ban Rate" },
] as const;
type SortOption = (typeof SORT_OPTIONS)[number]["value"];

const formatPercent = (value?: number, digits = 1) =>
	value === undefined ? "n/a" : `${(value * 100).toFixed(digits)}%`;

const toListedHero = ({ profile, meta }: ConsolidatedHeroOptional) => ({
	id: profile.id,
	name: profile.name,
	urlName: profile.url_name,
	difficulty: profile.difficulty,
	roles: profile.roles.map((role) => role.title),
	image: resolveImageSrc(
		profile.images.squarehead_big,
		profile.images.head_big,
		profile.images.painting,
	),
	winRate: meta?.win_rate ?? 0,
	pickRate: meta?.pick_rate ?? 0,
	banRate: meta?.ban_rate ?? 0,
});

export const Route = createFileRoute("/heroes/")({
	// The router parses `?search=1` as a number, and dropping unknown params here would 307 them away.
	validateSearch: z.looseObject({ search: z.unknown().optional() }),
	loader: async () => {
		const response = await fetch(makeUrl(`/v1/heroes?limit=${ALL_HEROES_LIMIT}&include=meta`));

		if (!response.ok) {
			throw new Error(`Failed to load heroes: ${response.status} ${response.statusText}`);
		}

		const heroes = (await response.json()) as ConsolidatedHeroOptional[];

		// Full profiles would put every hero's skills and tale into the HTML.
		return { heroes: heroes.map(toListedHero) };
	},
	head: () => ({
		meta: [{ property: "og:url", content: "https://loreofdawn.com/heroes" }],
		links: [{ rel: "canonical", href: "https://loreofdawn.com/heroes" }],
	}),
	pendingComponent: HeroesPending,
	component: HeroesPage,
});

function HeroesPending() {
	return (
		<div className="container mx-auto flex min-h-[60vh] max-w-6xl items-center justify-center px-4">
			<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
		</div>
	);
}

function HeroesPage() {
	const { heroes } = Route.useLoaderData();
	const searchParam = Route.useSearch().search;
	const search = searchParam === undefined ? "" : String(searchParam);
	const navigate = Route.useNavigate();
	const [selectedRole, setSelectedRole] = useState<Role>("All");
	const [sortBy, setSortBy] = useState<SortOption>("name");
	const [sortDesc, setSortDesc] = useState(false);

	const setSearch = (value: string) => {
		navigate({
			search: (prev) => ({ ...prev, search: value || undefined }),
			replace: true,
			resetScroll: false,
		});
	};

	const filteredHeroes = useMemo(() => {
		let result = [...heroes];

		if (search.trim()) {
			const searchLower = search.toLowerCase();
			result = result.filter((hero) => hero.name.toLowerCase().includes(searchLower));
		}

		if (selectedRole !== "All") {
			result = result.filter((hero) =>
				hero.roles.some((role) => role.toLowerCase() === selectedRole.toLowerCase()),
			);
		}

		result.sort((a, b) => {
			let comparison = 0;
			switch (sortBy) {
				case "name":
					comparison = a.name.localeCompare(b.name, "en-US");
					break;
				case "win_rate":
					comparison = a.winRate - b.winRate;
					break;
				case "pick_rate":
					comparison = a.pickRate - b.pickRate;
					break;
				case "ban_rate":
					comparison = a.banRate - b.banRate;
					break;
			}
			return sortDesc ? -comparison : comparison;
		});

		return result;
	}, [heroes, search, selectedRole, sortBy, sortDesc]);

	const toggleSort = (option: SortOption) => {
		if (sortBy === option) {
			setSortDesc(!sortDesc);
		} else {
			setSortBy(option);
			setSortDesc(option !== "name");
		}
	};

	return (
		<div className="container mx-auto max-w-6xl px-4 pb-16 pt-8">
			<header className="mb-8">
				<h1 className="mb-2 text-3xl font-bold tracking-tight sm:text-4xl">Heroes</h1>
				<p className="text-muted-foreground">
					Browse all {heroes.length} heroes with stats, counters, and builds
				</p>
			</header>

			<div className="mb-6 space-y-4">
				<div className="relative">
					<Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						type="text"
						placeholder="Search heroes..."
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						className="h-11 pl-10"
					/>
				</div>

				<div className="flex flex-wrap gap-2">
					{ROLES.map((role) => (
						<Button
							key={role}
							variant={selectedRole === role ? "default" : "outline"}
							size="sm"
							onClick={() => setSelectedRole(role)}
							className={
								selectedRole === role ? "bg-amber-500 text-amber-950 hover:bg-amber-600" : ""
							}
						>
							{role}
						</Button>
					))}
				</div>

				<div className="flex items-center gap-2 text-sm">
					<SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
					<span className="text-muted-foreground">Sort by:</span>
					<div className="flex flex-wrap gap-1">
						{SORT_OPTIONS.map((option) => (
							<Button
								key={option.value}
								variant="ghost"
								size="sm"
								onClick={() => toggleSort(option.value)}
								className={`gap-1 ${sortBy === option.value ? "bg-accent" : ""}`}
							>
								{option.label}
								{sortBy === option.value && (
									<ArrowUpDown
										className={`h-3 w-3 ${sortDesc ? "rotate-180" : ""} transition-transform`}
									/>
								)}
							</Button>
						))}
					</div>
				</div>
			</div>

			<p className="mb-4 text-sm text-muted-foreground">
				Showing {filteredHeroes.length} of {heroes.length} heroes
			</p>

			{filteredHeroes.length > 0 ? (
				<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{filteredHeroes.map((hero) => {
						const { winRate, pickRate, banRate } = hero;
						const isHighWinRate = winRate >= 0.52;
						const isHighBanRate = banRate >= 0.15;

						return (
							<Link
								key={hero.id}
								to="/heroes/$hero"
								params={{ hero: hero.urlName }}
								search={{ rank: DEFAULT_RANK }}
								className="group flex gap-4 rounded-xl border border-border/60 bg-card p-4 transition-colors hover:border-border hover:bg-accent/30"
							>
								<div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border/60">
									<img src={hero.image} alt={hero.name} className="h-full w-full object-cover" />
								</div>

								<div className="min-w-0 flex-1">
									<div className="mb-1 flex items-start justify-between gap-2">
										<h3 className="truncate font-semibold group-hover:text-amber-600">
											{hero.name}
										</h3>
										{hero.difficulty && (
											<span className="shrink-0 text-xs text-muted-foreground">
												{hero.difficulty}
											</span>
										)}
									</div>

									<div className="mb-2 flex flex-wrap gap-1">
										{hero.roles.slice(0, 2).map((role) => (
											<Badge key={role} variant="secondary" className="bg-background/60 text-xs">
												{tidyLabel(role)}
											</Badge>
										))}
									</div>

									<div className="flex items-center gap-3 text-xs">
										<span
											className={
												isHighWinRate
													? "font-medium text-emerald-600 dark:text-emerald-400"
													: "text-muted-foreground"
											}
										>
											{formatPercent(winRate)} WR
										</span>
										<span className="text-muted-foreground">{formatPercent(pickRate, 2)} PR</span>
										<span
											className={
												isHighBanRate
													? "font-medium text-amber-600 dark:text-amber-400"
													: "text-muted-foreground"
											}
										>
											{formatPercent(banRate)} BR
										</span>
									</div>
								</div>
							</Link>
						);
					})}
				</div>
			) : (
				<div className="flex min-h-[200px] items-center justify-center rounded-xl border border-dashed border-border/60">
					<p className="text-muted-foreground">No heroes found matching your filters</p>
				</div>
			)}
		</div>
	);
}
