import type { MlMetaSummary } from "@repo/database";
import type { RankId } from "@repo/utils";
import { makeUrl } from "@/lib/utils.api";

// The rates only feed the tier, so give up on them before they hold the page back.
const TIMEOUT_MS = 2000;

// The table route the tier list reads has the same rates but weighs 700 KB against 20 KB here.
export const fetchRates = async (rank: RankId): Promise<MlMetaSummary[]> => {
	try {
		const response = await fetch(makeUrl(`/v1/heroes/meta?name=all&rank=${rank}`), {
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
		return response.ok ? ((await response.json()) as MlMetaSummary[]) : [];
	} catch {
		return [];
	}
};
