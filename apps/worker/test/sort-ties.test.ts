import { heroMetaDataTable, heroProfileTable } from "@repo/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApi } from "./helpers/api";
import { resetDatabase, withDatabase } from "./helpers/database";
import { heroByUrlName, HEROES, profileRow } from "./helpers/seed";

const ids = HEROES.map((hero) => hero.id).sort((a, b) => a - b);

describe("heroes that tie on the sort", () => {
	beforeAll(async () => {
		await withDatabase((db) =>
			db.update(heroMetaDataTable).set({ pick_rate: 0.1, ban_rate: 0.1, win_rate: 0.5 }),
		);
	});
	afterAll(resetDatabase);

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

// Inserted last with a lower id, so insertion order disagrees with id order.
const ORIGINAL = heroByUrlName("edith");
const TWIN = { ...profileRow(ORIGINAL), id: 7, url_name: `${ORIGINAL.urlName}_two` };

describe("heroes that share a name", () => {
	beforeAll(async () => {
		await withDatabase((db) => db.insert(heroProfileTable).values(TWIN));
	});
	afterAll(resetDatabase);

	it.each(["", "?sort=name", "?sort=-name"])("are ordered by hero id for %j", async (query) => {
		const { get } = createApi();

		const { body } = await get(`/v1/heroes${query}`);

		const twins = (body as { profile: { id: number; name: string } }[])
			.map((row) => row.profile)
			.filter((profile) => profile.name === TWIN.name);
		expect(twins.map((profile) => profile.id)).toEqual([TWIN.id, ORIGINAL.id]);
	});
});
