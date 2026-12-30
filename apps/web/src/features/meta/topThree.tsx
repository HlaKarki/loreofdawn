import { Link } from "@tanstack/react-router";
import type { ConsolidatedHeroOptional } from "@repo/database";
import { Img } from "@/components/img";
import { UpdatedAtLabel } from "@/components/updated-at-label";
import { getWinRateColor } from "@/features/stats/table-styles";
import { tidyLabel } from "@/lib/utils";
import { resolveImageSrc } from "@/lib/images";

type TopThreeProps = {
	data: ConsolidatedHeroOptional[];
	title?: string;
	description?: string;
	rank: string;
};

export const TopThree = ({ data, title = "Top Heroes", description, rank }: TopThreeProps) => {
	const updatedAt = data[0]?.meta?.updatedAt;

	return (
		<section>
			<div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<h2 className="text-2xl font-bold tracking-tight">{title}</h2>
					{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
				</div>
				{updatedAt && <UpdatedAtLabel date={updatedAt} />}
			</div>

			{data.length > 0 && (
				<div className="overflow-hidden rounded-xl border border-border/60 bg-card">
					{data.map((hero, index) => {
						const image = resolveImageSrc(
							hero.profile.images.squarehead,
							hero.profile.images.squarehead_big,
							hero.profile.images.head,
							hero.profile.images.head_big,
						);
						return (
							<Link
								key={hero.profile.id}
								to="/heroes/$hero"
								params={{ hero: hero.profile.url_name }}
								search={{ rank }}
								className="grid grid-cols-[2rem_2.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 border-b border-border/50 px-3 py-2 transition-colors last:border-b-0 hover:bg-accent/40 sm:grid-cols-[2rem_2.75rem_minmax(0,1fr)_repeat(3,6.25rem)] sm:gap-4 sm:px-4 sm:py-3"
							>
								<span className="text-center font-mono text-xs text-muted-foreground">
									0{index + 1}
								</span>
								<Img
									src={image}
									alt={hero.profile.name}
									className="h-9 w-9 rounded-full object-cover sm:h-11 sm:w-11"
									sizes="44px"
								/>
								<div className="min-w-0">
									<h3 className="truncate font-semibold">{hero.profile.name}</h3>
									<p className="truncate text-xs text-muted-foreground">
										{hero.profile.roles.map((role) => tidyLabel(role.title)).join(", ")}
									</p>
								</div>
								{hero.meta && (
									<div className="col-span-3 grid grid-cols-3 gap-2 pl-14 sm:pl-0">
										{[
											["Win", hero.meta.win_rate, getWinRateColor(hero.meta.win_rate)],
											["Pick", hero.meta.pick_rate, "text-foreground"],
											["Ban", hero.meta.ban_rate, "text-primary"],
										].map(([label, value, color]) => (
											<div key={String(label)} className="text-right sm:text-left">
												<span className="block text-[9px] uppercase tracking-wide text-muted-foreground sm:text-[10px]">
													{label}
												</span>
												<span className={`font-mono text-xs font-semibold sm:text-sm ${color}`}>
													{(Number(value) * 100).toFixed(1)}%
												</span>
											</div>
										))}
									</div>
								)}
							</Link>
						);
					})}
				</div>
			)}
		</section>
	);
};
