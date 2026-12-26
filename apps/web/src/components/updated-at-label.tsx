export function UpdatedAtLabel({ date }: { date: number }) {
	const d = new Date(date);

	return (
		<p className="text-xs text-muted-foreground">
			Live from MLBB ·{" "}
			<time dateTime={d.toISOString()}>
				{d.toLocaleString(undefined, {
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
