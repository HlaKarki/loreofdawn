import { formatPercentage } from "@/features/stats/table-styles";
import {
	BAN_WEIGHT,
	EVEN_WIN_RATE,
	PICK_WEIGHT,
	RARE_LABEL,
	RARE_PICK_RATE,
	TIER_PERCENTS,
} from "./tierize";

export function TierFormula() {
	const { S, A, B, C } = TIER_PERCENTS;
	const even = `${EVEN_WIN_RATE * 100}%`;

	return (
		<details className="mt-8 max-w-prose space-y-2 text-sm text-muted-foreground">
			<summary className="cursor-pointer text-foreground">How tiers work</summary>
			<p>
				A hero's score at a rank is its win rate minus {even}, plus {BAN_WEIGHT} times its ban rate,
				plus {PICK_WEIGHT} times its pick rate.
			</p>
			<p>
				Heroes are sorted by score. The top {S}% are S, the next {A}% are A, the next {B}% are B,
				the next {C}% are C and the rest are D.
			</p>
			<p>
				A hero's pick rate is divided by the share of games where it was not banned. A hero under{" "}
				{formatPercentage(RARE_PICK_RATE)} after that is marked {RARE_LABEL}, because its win rate
				rests on few games.
			</p>
			<p>
				A rarely picked hero, or one with a win rate under {even}, cannot be in S. One that places
				there is listed in A.
			</p>
		</details>
	);
}
