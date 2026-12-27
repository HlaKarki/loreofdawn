import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { UserCreditsView } from "./user-credits-view";
import { resetDateLabel, usagePercent } from "@/lib/credits";

// The real popover leaves its body unmounted while closed, so render every part inline.
vi.mock("./ui/popover", () => {
	const Inline = ({ children }: { children: ReactNode }) => children;
	return { Popover: Inline, PopoverTrigger: Inline, PopoverContent: Inline };
});

const props = { remaining: 30, total: 50, resetAt: new Date(2027, 0, 5, 12).getTime() };

const render = () => renderToStaticMarkup(createElement(UserCreditsView, props));

const textIn = (markup: string, element: RegExp) =>
	markup.match(element)?.[1].replace(/<[^>]*>/g, "");

describe("UserCreditsView", () => {
	it("shows the remaining credits on the badge", () => {
		expect(textIn(render(), /<button[^>]*>(.*?)<\/button>/)).toBe(String(props.remaining));
	});

	it("shows the remaining credits out of the total in the popover", () => {
		const markup = render();

		expect(textIn(markup, /<h3[^>]*>(.*?)<\/h3>/)).toBe(String(props.remaining));
		expect(markup).toContain(`>/ ${props.total}<`);
	});

	it("counts the used credits", () => {
		expect(textIn(render(), /(-?\d+) <span[^>]*>used</)).toBe(
			String(props.total - props.remaining),
		);
	});

	it("fills the bar to the used share", () => {
		expect(render()).toContain(`width:${usagePercent(props.remaining, props.total)}%`);
	});

	it("names the reset date", () => {
		expect(render()).toContain(`>Resets ${resetDateLabel(props.resetAt)}<`);
	});
});
