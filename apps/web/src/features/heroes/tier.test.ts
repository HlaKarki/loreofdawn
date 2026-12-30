import type { MlMetaSummary } from "@repo/database";
import { describe, expect, it } from "vitest";
import { tierOf } from "./tier";

const row = (url_name: string, win_rate: number, pick_rate = 0.01): MlMetaSummary => ({
	id: 1,
	name: url_name,
	url_name,
	rank: "overall",
	win_rate,
	pick_rate,
	ban_rate: 0,
	updatedAt: 0,
});

const ROWS = Array.from({ length: 20 }, (_, place) => row(`hero_${place}`, 0.6 - place / 100));

describe("tierOf", () => {
	it("places a hero by its score among every hero of the rank", () => {
		expect(tierOf(ROWS, "hero_0")).toEqual({ tier: "S", rare: false });
		expect(tierOf(ROWS, "hero_19")).toEqual({ tier: "D", rare: false });
	});

	it("marks a rarely picked hero and keeps it out of S", () => {
		const rows = [row("sleeper", 0.7, 0.001), ...ROWS];

		expect(tierOf(rows, "sleeper")).toEqual({ tier: "A", rare: true });
	});

	it("gives no tier to a hero with no rates at the rank", () => {
		expect(tierOf(ROWS, "nobody")).toBeNull();
		expect(tierOf([], "hero_0")).toBeNull();
	});
});
