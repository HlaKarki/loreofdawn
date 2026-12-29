import { useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useState } from "react";
import { Img } from "@/components/img";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { PickLink, picksSearch, type PickableHero } from "./pick-link";
import { MAX_ENEMIES, searchHeroes, togglePick } from "./picks";

const SLOTS = Array.from({ length: MAX_ENEMIES }, (_, place) => place);

export function CounterPicker({
	heroes,
	picks,
}: {
	heroes: PickableHero[];
	picks: PickableHero[];
}) {
	const navigate = useNavigate();
	const [query, setQuery] = useState("");
	const matches = searchHeroes(heroes, query);
	const full = picks.length === MAX_ENEMIES;

	const pickFirstMatch = () => {
		const first = matches.find((hero) => !picks.includes(hero));
		if (!query.trim() || !first || full) return;
		navigate({
			to: "/counters",
			search: picksSearch(togglePick(picks, first)),
			replace: true,
			resetScroll: false,
		});
		setQuery("");
	};

	// Closing the phone keyboard after a tap brings the suggestions back into view.
	const afterTap = () => {
		setQuery("");
		if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
	};

	const searchBox = (className: string) => (
		<div className={cn("flex items-center", className)}>
			<Input
				type="search"
				aria-label="Search heroes"
				placeholder="Search heroes"
				autoComplete="off"
				enterKeyHint="go"
				value={query}
				onChange={(event) => setQuery(event.target.value)}
				onKeyDown={(event) => event.key === "Enter" && pickFirstMatch()}
				className="h-11"
			/>
		</div>
	);

	return (
		<section
			id="counter-picker"
			aria-label="Enemy picks"
			className="flex flex-col gap-2 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:h-(--counter-dock-height) max-sm:border-t max-sm:bg-background max-sm:px-3 max-sm:pt-2 max-sm:pb-4 lg:sticky lg:top-20"
		>
			<ol aria-label="Picked enemies" className="grid grid-cols-5 gap-2">
				{SLOTS.map((place) => {
					const hero = picks[place];
					return hero ? (
						<li key={hero.urlName}>
							<PickLink
								picks={picks}
								hero={hero}
								aria-label={`Remove ${hero.name}`}
								className="relative flex h-12 items-center justify-center rounded-lg border border-brand bg-brand/10 outline-none focus-visible:ring-2 focus-visible:ring-brand active:bg-brand/30"
							>
								<Img
									src={hero.image}
									alt=""
									width={40}
									height={40}
									priority
									className="size-10 rounded-md bg-muted object-cover"
								/>
								<X
									aria-hidden="true"
									className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-brand p-0.5 text-brand-foreground"
								/>
							</PickLink>
						</li>
					) : (
						<li
							key={place}
							aria-hidden="true"
							className="h-12 rounded-lg border border-dashed border-input"
						/>
					);
				})}
			</ol>

			{/* One copy per width keeps tab order on what shows, since the hidden one is skipped. */}
			{searchBox("max-sm:hidden")}

			{matches.length > 0 ? (
				<ul
					aria-label="Heroes"
					className={cn(
						"grid grid-cols-6 content-start gap-y-1 overflow-y-auto overscroll-contain max-sm:min-h-0 max-sm:flex-1 sm:max-h-72 sm:grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] lg:max-h-[calc(100svh-18rem)]",
						// Few matches sit next to the search box, where the thumb and the keyboard leave them.
						query && "max-sm:[align-content:safe_end]",
					)}
				>
					{matches.map((hero) => {
						const isPicked = picks.includes(hero);
						return (
							<li key={hero.urlName}>
								<PickLink
									picks={picks}
									hero={hero}
									disabled={full && !isPicked}
									aria-current={isPicked ? "true" : undefined}
									onClick={afterTap}
									className={cn(
										"flex flex-col items-center gap-0.5 rounded-lg py-1 text-center outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset active:bg-accent aria-disabled:opacity-40",
										isPicked && "bg-brand/15 text-brand",
									)}
								>
									<Img
										src={hero.image}
										alt=""
										width={48}
										height={48}
										className={cn(
											"size-12 rounded-lg bg-muted object-cover",
											isPicked && "ring-2 ring-brand",
										)}
									/>
									<span className="w-full truncate px-0.5 text-[0.6875rem] leading-tight">
										{hero.name}
									</span>
								</PickLink>
							</li>
						);
					})}
				</ul>
			) : (
				<p className="text-sm text-muted-foreground max-sm:flex max-sm:flex-1 max-sm:items-end">
					No hero matches "{query.trim()}".
				</p>
			)}

			{/* The right padding leaves room for the floating chat button. */}
			{searchBox("h-15 pr-18 sm:hidden")}
		</section>
	);
}
