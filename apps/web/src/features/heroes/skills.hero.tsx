import type { MlHeroProfile } from "@repo/database";
import { Img } from "@/components/img";
import { resolveImageSrc } from "@/lib/images";
import { tidyLabel } from "@/lib/utils";

export const HeroSkills = ({ data }: { data: MlHeroProfile }) => {
	if (!data.skills?.length) return null;

	return (
		<section aria-labelledby="skills">
			<h2 id="skills" className="mb-1 text-lg font-semibold">
				Skills
			</h2>
			<ul className="grid lg:grid-cols-2 lg:gap-x-8">
				{data.skills.map((skill, place) => (
					<li key={place} className="flex gap-3 border-t py-3">
						<Img
							src={resolveImageSrc(skill.icon)}
							alt=""
							width={48}
							height={48}
							className="size-12 shrink-0 rounded-lg bg-muted object-cover"
						/>
						<div className="min-w-0 flex-1">
							<div className="mb-1 flex flex-wrap items-center gap-2">
								<h3 className="font-semibold">{tidyLabel(skill.name)}</h3>
								{skill.tags?.map((tag) => (
									<span key={tag} className="rounded bg-secondary px-1.5 py-0.5 text-xs">
										{tag}
									</span>
								))}
							</div>
							<p className="text-sm text-muted-foreground">{skill.description}</p>
							<p className="mt-1 flex gap-4 text-xs tabular-nums">
								{skill.cd > 0 && <span>Cooldown {skill.cd}s</span>}
								{skill.mana > 0 && <span>Mana {skill.mana}</span>}
							</p>
						</div>
					</li>
				))}
			</ul>
		</section>
	);
};
