import { afterEach, describe, expect, it, vi } from "vitest";
import { createDb } from "../src/db";
import { runMlSync } from "../src/services/ml-sync/run";
import { createApi } from "./helpers/api";
import { network } from "./helpers/network";

afterEach(() => vi.restoreAllMocks());

describe("a failed sync stage", () => {
	it("logs the error and its cause on one line", async () => {
		network.use(() => {
			throw new Error("connection failed", { cause: new Error("socket closed") });
		});
		const log = vi.spyOn(console, "error").mockImplementation(() => {});
		const { env } = createApi();

		await runMlSync(createDb(env.HYPERDRIVE.connectionString), env);

		expect(log).toHaveBeenCalledWith(
			"[ml-sync] heroList failed: connection failed, cause: socket closed",
		);
	});
});
