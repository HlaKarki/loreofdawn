import type { StatsByRolesType } from "@repo/database";
import { UpdatedAtLabel } from "@/components/updated-at-label";
import { getWinRateColor } from "@/features/stats/table-styles";
import { tidyLabel } from "@/lib/utils";

type StatsByRolesProps = {
	data: StatsByRolesType[];
	lastUpdated?: number;
};

const percent = (value: number, digits = 1) => `${(value * 100).toFixed(digits)}%`;

export const StatsByRoles = ({ data, lastUpdated }: StatsByRolesProps) => {
	if (!data?.length) return null;

	const sortedRoles = [...data].sort((a, b) => b.averageWinRate - a.averageWinRate);

	return (
		<section>
			<div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<h2 className="text-2xl font-bold tracking-tight">Role Comparison</h2>
					<p className="mt-1 text-sm text-muted-foreground">Average rates across each hero role</p>
				</div>
				{lastUpdated && <UpdatedAtLabel date={lastUpdated} />}
			</div>

			<div className="overflow-x-auto rounded-xl border border-border/60 bg-card">
				<table className="w-full min-w-[340px] border-collapse text-left">
					<thead className="bg-muted/50 text-[10px] uppercase tracking-wide text-muted-foreground sm:text-xs">
						<tr>
							<th className="px-3 py-3 font-medium sm:px-4">Role</th>
							<th className="px-2 py-3 text-right font-medium">Heroes</th>
							<th className="px-2 py-3 text-right font-medium">Win</th>
							<th className="px-2 py-3 text-right font-medium">Pick</th>
							<th className="px-3 py-3 text-right font-medium sm:px-4">Ban</th>
						</tr>
					</thead>
					<tbody>
						{sortedRoles.map((role) => (
							<tr key={role.role} className="border-t border-border/50">
								<th scope="row" className="px-3 py-3 text-sm font-semibold sm:px-4">
									{tidyLabel(role.role)}
								</th>
								<td className="px-2 py-3 text-right font-mono text-xs text-muted-foreground sm:text-sm">
									{role.heroCount}
								</td>
								<td
									className={`px-2 py-3 text-right font-mono text-xs font-semibold sm:text-sm ${getWinRateColor(role.averageWinRate)}`}
								>
									{percent(role.averageWinRate)}
								</td>
								<td className="px-2 py-3 text-right font-mono text-xs font-semibold sm:text-sm">
									{percent(role.averagePickRate, 2)}
								</td>
								<td className="px-3 py-3 text-right font-mono text-xs font-semibold text-primary sm:px-4 sm:text-sm">
									{percent(role.averageBanRate)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</section>
	);
};
