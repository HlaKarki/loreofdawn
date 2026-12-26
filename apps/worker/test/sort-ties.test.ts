import { heroMetaDataTable } from "@repo/database";
import { beforeAll, describe, expect, it } from "vitest";
import { createApi } from "./helpers/api";
import { withDatabase } from "./helpers/database";
import { HEROES } from "./helpers/seed";

const ids = HEROES.map((hero) => hero.id).sort((a, b) => a - b);

beforeAll(async () => {
	await withDatabase((db) =>
		db.update(heroMetaDataTable).set({ pick_rate: 0.1, ban_rate: 0.1, win_rate: 0.5 }),
	);
});

describe("heroes that tie on the sort", () => {
	it.each([
		"win_rate",
		"-win_rate",
		"pick_rate",
		"-pick_rate",
		"ban_rate",
		"-ban_rate",
		"-ban_rate,-win_rate,-pick_rate",
	])("are ordered by hero id for sort=%s", async (sort) => {
		const { get } = createApi();

		const { body } = await get(`/v1/heroes?sort=${sort}`);

		expect((body as { profile: { id: number } }[]).map((row) => row.profile.id)).toEqual(ids);
	});
});
