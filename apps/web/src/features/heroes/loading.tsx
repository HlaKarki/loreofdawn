import { useEffect } from "react";
import { cn } from "@/lib/utils";

function Placeholder({ className }: { className: string }) {
	return <div className={cn("animate-pulse rounded-md bg-muted", className)} />;
}

export default function Loading() {
	useEffect(() => {
		window.scrollTo({ top: 0, left: 0, behavior: "auto" });
	}, []);

	return (
		<div className="mx-auto w-full max-w-6xl space-y-4 px-4 sm:px-6" aria-busy="true">
			<div className="flex gap-4">
				<Placeholder className="size-24 shrink-0 rounded-lg sm:size-32" />
				<div className="flex-1 space-y-3">
					<Placeholder className="h-8 w-48" />
					<Placeholder className="h-4 w-full max-w-80" />
					<Placeholder className="h-4 w-40" />
				</div>
			</div>
			<Placeholder className="h-9 w-40" />
			<Placeholder className="h-20 max-w-xl" />
			<Placeholder className="h-10 w-48" />
			<div className="grid gap-6 pt-4 lg:grid-cols-2 lg:gap-x-8">
				<Placeholder className="h-72" />
				<Placeholder className="h-72" />
			</div>
		</div>
	);
}
