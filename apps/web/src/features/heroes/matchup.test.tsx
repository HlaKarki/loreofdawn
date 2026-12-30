import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HeroMatchup } from "./matchup.hero";

describe("HeroMatchup", () => {
	it("renders nothing when every list is empty", () => {
		const data = {
			id: 1,
			name: "Edith",
			url_name: "edith",
			rank: "glory",
			updatedAt: 0,
			best_counter: [],
			worst_counter: [],
			most_compatible: [],
			least_compatible: [],
		};

		expect(renderToString(<HeroMatchup data={data} name="Edith" rank="glory" />)).toBe("");
	});
});
