import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/lores")({
	component: LoreLayout,
});

function LoreLayout() {
	return (
		<div className="font-quicksand">
			<Outlet />
		</div>
	);
}
