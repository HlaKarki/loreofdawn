import { Link } from "@tanstack/react-router";
import { formatPicks, togglePick } from "./picks";

export type PickableHero = {
	id: number;
	name: string;
	urlName: string;
	image: string;
	rare: boolean;
};

export const picksSearch =
	(picks: readonly PickableHero[]) =>
	<T extends object>(previous: T) => ({ ...previous, enemies: formatPicks(picks) });

type PickLinkProps = Omit<React.ComponentProps<"a">, "href"> & {
	picks: readonly PickableHero[];
	hero: PickableHero;
	disabled?: boolean;
};

export function PickLink({ picks, hero, ...props }: PickLinkProps) {
	return (
		<Link
			{...props}
			to="/counters"
			search={picksSearch(togglePick(picks, hero))}
			replace
			resetScroll={false}
			rel="nofollow"
			preload={false}
			activeOptions={{ exact: true, explicitUndefined: true }}
		/>
	);
}
