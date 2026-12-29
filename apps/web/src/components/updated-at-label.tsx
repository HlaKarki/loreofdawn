import { useHydrated } from "@tanstack/react-router";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Built by hand because browsers word the same date differently, such as "Dec 29 at 9:41 PM" in Safari.
const utcLabel = (d: Date) => {
	const hour = d.getUTCHours();
	const minute = String(d.getUTCMinutes()).padStart(2, "0");
	return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"} UTC`;
};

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
				{hydrated
					? d.toLocaleString(undefined, {
							month: "short",
							day: "numeric",
							hour: "numeric",
							minute: "2-digit",
							timeZoneName: "short",
						})
					: utcLabel(d)}
			</time>
		</p>
	);
}
