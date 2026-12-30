import type { MlHeroProfile } from "@repo/database";

export const HeroTale = ({ data }: { data: MlHeroProfile }) => {
	if (!data.tale) return null;

	return (
		<section aria-labelledby="tale">
			<h2 id="tale" className="mb-1 text-lg font-semibold">
				Tale
			</h2>
			<p className="max-w-prose leading-relaxed text-muted-foreground">{data.tale}</p>
		</section>
	);
};
