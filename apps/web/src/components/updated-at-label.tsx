import { useHydrated } from "@tanstack/react-router";

export function UpdatedAtLabel({
	date,
	prefix = "Live from MLBB ·",
}: {
	date: number;
	prefix?: string;
}) {
	// The server cannot know the visitor's locale or time zone, so both render UTC until hydration.
	const hydrated = useHydrated();
	const d = new Date(date);

	return (
		<p className="text-xs text-muted-foreground">
			{prefix}{" "}
			<time dateTime={d.toISOString()}>
				{d.toLocaleString(hydrated ? undefined : "en-US", {
					timeZone: hydrated ? undefined : "UTC",
					month: "short",
					day: "numeric",
					hour: "numeric",
					minute: "2-digit",
					timeZoneName: "short",
				})}
			</time>
		</p>
	);
}
