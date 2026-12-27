import { afterEach, describe, expect, it, vi } from "vitest";
import { INTERNAL_ERROR } from "../src/errors";
import { createApi } from "./helpers/api";

afterEach(() => vi.restoreAllMocks());

describe("an unexpected error", () => {
	it("is logged and answered without its message", async () => {
		const failure = new Error("kv unavailable");
		const log = vi.spyOn(console, "error").mockImplementation(() => {});
		const { get } = createApi({
			KV: {
				get: async () => {
					throw failure;
				},
			} as unknown as KVNamespace,
		});

		expect(await get("/v1/heroes/list")).toEqual({
			status: 500,
			body: INTERNAL_ERROR,
		});
		expect(log).toHaveBeenCalledWith(expect.any(String), failure);
	});
});
