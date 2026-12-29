// @vitest-environment happy-dom
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UpdatedAtLabel } from "./updated-at-label";

const DATE = Date.UTC(2026, 11, 25, 22, 11);

describe("UpdatedAtLabel", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("hydrates a UTC server render in a browser elsewhere, then shows local time", async () => {
		Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
		const container = document.createElement("div");
		vi.stubEnv("TZ", "UTC");
		container.innerHTML = renderToString(<UpdatedAtLabel date={DATE} />);
		expect(container.textContent).toContain("10:11 PM UTC");

		vi.stubEnv("TZ", "America/New_York");
		const errors: unknown[] = [];
		const root = await act(async () =>
			hydrateRoot(container, <UpdatedAtLabel date={DATE} />, {
				onRecoverableError: (error) => errors.push(error),
			}),
		);

		expect(errors).toEqual([]);
		expect(container.textContent).toContain("5:11 PM EST");
		await act(async () => root.unmount());
	});
});
