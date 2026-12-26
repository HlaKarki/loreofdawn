export const usagePercent = (remaining: number, total: number) =>
	total > 0 ? ((total - remaining) / total) * 100 : 0;

export const resetDateLabel = (resetAt: number) =>
	new Date(resetAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
