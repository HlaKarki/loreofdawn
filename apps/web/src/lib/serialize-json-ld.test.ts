import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "./serialize-json-ld";

describe("serializeJsonLd", () => {
	const data = {
		headline: "</script><script>alert(1)</script>",
		description: "Fish & chips > <!--",
		keywords: ["<", "\\u003c"],
	};

	it("leaves nothing that can end the script tag", () => {
		expect(serializeJsonLd(data)).not.toMatch(/[<>&]/);
	});

	it("parses back to the same data", () => {
		expect(JSON.parse(serializeJsonLd(data))).toEqual(data);
	});
});
