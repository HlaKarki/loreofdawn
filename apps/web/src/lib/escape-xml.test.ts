import { describe, expect, it } from "vitest";

import { escapeXml } from "./escape-xml";

describe("escapeXml", () => {
	it("escapes a slug that holds markup characters", () => {
		expect(escapeXml("https://loreofdawn.com/heroes/tom&<jerry>")).toBe(
			"https://loreofdawn.com/heroes/tom&amp;&lt;jerry&gt;",
		);
	});

	it("escapes both kinds of quote", () => {
		expect(escapeXml(`chang'e "the moon"`)).toBe("chang&apos;e &quot;the moon&quot;");
	});

	it("escapes an ampersand that already starts an entity", () => {
		expect(escapeXml("&amp;")).toBe("&amp;amp;");
	});
});
