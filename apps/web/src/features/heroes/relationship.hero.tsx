import type { MlHeroProfile } from "@repo/database";
import { HeroTile } from "@/components/hero-tile";
import { resolveImageSrc } from "@/lib/images";
import { tidyLabel, toUrlName } from "@/lib/utils";

const GROUPS = [
	{ key: "strong_against", title: "Strong Against" },
	{ key: "weak_against", title: "Weak Against" },
	{ key: "compatible_with", title: "Compatible With" },
] as const;

export const HeroRelationship = ({ data, rank }: { data: MlHeroProfile; rank: string }) => (
	<div className="grid gap-6 lg:grid-cols-3 lg:gap-x-8">
		{GROUPS.map(({ key, title }) =>
			data.relation?.[key]?.length ? (
				<section key={key} aria-labelledby={key}>
					<h2 id={key} className="mb-1 text-lg font-semibold">
						{title}
					</h2>
					{data.relation[key].map((relation, place) => (
						<div key={place} className="border-t py-2">
							<p className="text-sm text-muted-foreground">{relation.description}</p>
							<ul className="mt-2 grid grid-cols-5 gap-1">
								{relation.heroes.map((hero) => (
									<li key={hero.id}>
										<HeroTile
											name={tidyLabel(hero.name)}
											urlName={toUrlName(hero.name)}
											image={resolveImageSrc(hero.image)}
											rank={rank}
										/>
									</li>
								))}
							</ul>
						</div>
					))}
				</section>
			) : null,
		)}
	</div>
);
