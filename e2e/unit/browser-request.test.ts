import { describe, expect, it } from "vitest";
import { handleBrowserRequest } from "../lib/browser-request";

const handle = (url: string, type = "image") => handleBrowserRequest(new URL(url), type);

describe("handleBrowserRequest", () => {
	it("stubs images from the host the fixtures use", () => {
		expect(handle("https://akmweb.youngjoygame.com/web/hero.png")).toBe("pixel");
	});

	it("refuses images from every other host", () => {
		expect(handle("https://example.com/hero.png")).toBe("refuse");
		expect(handle("https://akmweb.youngjoygame.com.example.com/hero.png")).toBe("refuse");
		expect(handle("https://play.mobilelegends.com/hero.png")).toBe("refuse");
	});

	it("refuses anything but an image from the image host", () => {
		expect(handle("https://akmweb.youngjoygame.com/app.js", "script")).toBe("refuse");
	});

	it("lets the local site and fixtures through and stubs the known scripts", () => {
		expect(handle("http://127.0.0.1:4311/v1/wikis", "fetch")).toBe("continue");
		expect(handle("https://clerk.e2e.invalid/clerk.js", "script")).toBe("abort");
		expect(handle("https://assets.onedollarstats.com/stonks.js", "script")).toBe("empty-script");
	});
});
