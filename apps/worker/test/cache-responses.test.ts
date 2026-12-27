import { describe, expect, it } from "vitest";
import { RANK_LABEL } from "../src/services/ml-sync/run";
import { createApi } from "./helpers/api";
import { HEROES, profileRow } from "./helpers/seed";

const RANKS = Object.values(RANK_LABEL);
const BY_ID = [...HEROES].sort((a, b) => a.id - b.id);
const ROLES = [...new Set(HEROES.flatMap((hero) => hero.roles))].sort();

describe("the cached hero routes", () => {
	it("answer with the requested hero and rank on the cold and the cached read", async () => {
		const { get, kv } = createApi();
		const paths = new Set<string>();
		const readTwice = async (path: string, body: unknown) => {
			paths.add(path);
			for (const read of ["cold", "cached"]) {
				expect(await get(path), `${read} read of ${path}`).toEqual({ status: 200, body });
			}
		};
		const owned = (id: number, rank: string) =>
			expect.objectContaining({
				profile: expect.objectContaining({ id }),
				meta: expect.objectContaining({ id, rank }),
			});

		for (const rank of RANKS) {
			for (const hero of HEROES) {
				const name = encodeURIComponent(hero.urlName);
				await readTwice(`/v1/heroes/${name}/${rank}`, owned(hero.id, rank));
				await readTwice(
					`/v1/heroes/assets/${name}`,
					expect.objectContaining({ images: profileRow(hero).images }),
				);
				await readTwice(`/v1/heroes/meta?name=${name}&rank=${rank}`, [
					expect.objectContaining({ id: hero.id, rank }),
				]);
			}
			await readTwice(
				`/v1/heroes/table?rank=${rank}`,
				BY_ID.map((hero) => owned(hero.id, rank)),
			);
			await readTwice(`/v1/heroes/stats_by_role?rank=${rank}`, {
				data: ROLES.map((role) => expect.objectContaining({ role, rank })),
			});
		}

		expect(kv.puts).toHaveLength(paths.size);
	});
});
