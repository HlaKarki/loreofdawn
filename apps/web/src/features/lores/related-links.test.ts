import { describe, expect, it } from "vitest";
import { linkRelated } from "./related-links";

const relationships = {
	allies: ["chang_e", "sora"],
	rivals: ["dr_rooney"],
	family: [],
	mentors: [],
	relatedHeroes: ["x_borg"],
};

describe("linkRelated", () => {
	const targets = linkRelated(relationships, ["chang'e", "x.borg"], ["chang'e", "x.borg", "sora"]);

	it("points a name at the lore it spells differently", () => {
		expect(targets.chang_e).toEqual({ lore: "chang'e" });
		expect(targets.x_borg).toEqual({ lore: "x.borg" });
	});

	it("points a hero without a lore at the hero page", () => {
		expect(targets.sora).toEqual({ hero: "sora" });
	});

	it("leaves a name with no page without a target", () => {
		expect(targets).not.toHaveProperty("dr_rooney");
	});
});
