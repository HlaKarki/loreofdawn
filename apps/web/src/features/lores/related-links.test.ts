import { describe, expect, it } from "vitest";
import { linkRelated, loreSlugFor } from "./related-links";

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

describe("with a lookup that failed", () => {
	it("links every name to its lore when the lore names are unknown", () => {
		const targets = linkRelated(relationships, null, null);

		expect(targets.dr_rooney).toEqual({ lore: "dr_rooney" });
		expect(targets.sora).toEqual({ lore: "sora" });
		expect(loreSlugFor(null, "sora")).toBe("sora");
	});

	it("still drops dead links when only the hero names are unknown", () => {
		const targets = linkRelated(relationships, ["chang'e"], null);

		expect(targets).toEqual({ chang_e: { lore: "chang'e" } });
	});
});
