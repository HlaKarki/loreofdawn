import type { ConsolidatedHeroOptional } from "@repo/database";
import { Link } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { Img } from "@/components/img";
import { Button } from "@/components/ui/button";
import { formatPercentage } from "@/features/stats/table-styles";
import { resolveImageSrc } from "@/lib/images";
import { tidyLabel } from "@/lib/utils";

type HeroOfTheDayProps = {
	hero: ConsolidatedHeroOptional | null;
	loreSlug: string | null;
};

export const HeroOfTheDay = ({ hero, loreSlug }: HeroOfTheDayProps) => {
	if (!hero) return null;

	const { profile, meta } = hero;
	const image = resolveImageSrc(
		profile.images.head_big,
		profile.images.squarehead_big,
		profile.images.painting,
	);

	return (
		<section aria-labelledby="hero-of-the-day">
			<h2 id="hero-of-the-day" className="text-lg font-semibold">
				Hero of the day
			</h2>

			<div className="mt-2 flex gap-3">
				<Img
					src={image}
					alt=""
					width={80}
					height={80}
					className="size-20 shrink-0 rounded-lg bg-muted object-cover"
				/>
				<div className="min-w-0">
					<h3 className="font-semibold">{profile.name}</h3>
					<p className="text-xs text-muted-foreground">
						{profile.roles.map((role) => tidyLabel(role.title)).join(", ")}
					</p>
					{profile.tagline && (
						<p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{profile.tagline}</p>
					)}
				</div>
			</div>

			{meta && (
				<dl className="mt-3 grid grid-cols-3 gap-2 border-y py-2">
					{[
						{ label: "Win rate", value: meta.win_rate },
						{ label: "Pick rate", value: meta.pick_rate },
						{ label: "Ban rate", value: meta.ban_rate },
					].map(({ label, value }) => (
						<div key={label}>
							<dt className="text-xs text-muted-foreground">{label}</dt>
							<dd className="text-lg font-bold tabular-nums">{formatPercentage(value)}</dd>
						</div>
					))}
				</dl>
			)}

			<div className="mt-3 flex flex-wrap gap-2">
				<Button asChild variant="secondary" className="h-10">
					<Link to="/heroes/$hero" params={{ hero: profile.url_name }}>
						View hero
					</Link>
				</Button>
				{loreSlug && (
					<Button asChild variant="ghost" className="h-10 gap-2">
						<Link to="/lores/$hero" params={{ hero: loreSlug }}>
							<BookOpen aria-hidden="true" className="size-4" />
							Read lore
						</Link>
					</Button>
				)}
			</div>
		</section>
	);
};
