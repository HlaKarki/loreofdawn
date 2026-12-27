import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { UserCredits } from "./user-credits";
import { UserCreditsView } from "./user-credits-view";

const useUserDb = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/userUser.db", () => ({ useUserDb }));
vi.mock("./user-credits-view", () => ({ UserCreditsView: vi.fn(() => "view") }));

const user = {
	credits_remaining: 30,
	credits_total: 50,
	credits_reset_at: new Date(2027, 0, 5, 12).getTime(),
};

const render = (query: { data: typeof user | undefined; error: Error | null }) => {
	vi.mocked(UserCreditsView).mockClear();
	useUserDb.mockReturnValue(query);
	return renderToStaticMarkup(createElement(UserCredits));
};

describe("UserCredits", () => {
	it("passes the user's credits and reset time to the view", () => {
		render({ data: user, error: null });

		expect(vi.mocked(UserCreditsView).mock.calls[0]?.[0]).toEqual({
			remaining: user.credits_remaining,
			total: user.credits_total,
			resetAt: user.credits_reset_at,
		});
	});

	it.each([
		["the request failed", { data: user, error: new Error("Request failed") }],
		["there is no user", { data: undefined, error: null }],
	])("renders nothing when %s", (_case, query) => {
		expect(render(query)).toBe("");
		expect(UserCreditsView).not.toHaveBeenCalled();
	});
});
