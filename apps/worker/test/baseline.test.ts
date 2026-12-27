import { describe, expect, it } from "vitest";
import { RANK_LABEL } from "../src/services/ml-sync/run";
import { createApi } from "./helpers/api";
import { network } from "./helpers/network";
import {
	graphRow,
	heroByUrlName,
	HEROES,
	listRow,
	LORES,
	matchupRow,
	metaRow,
	profileRow,
	RANKS,
} from "./helpers/seed";

const AWKWARD = [
	"edith",
	"chang'e",
	"yi_sun-shin",
	"lapu-lapu",
	"x.borg",
	"popol_and_kupa",
] as const;

const byId = <T extends { id: number }>(rows: T[]) => rows.toSorted((a, b) => a.id - b.id);
const byText = <T>(rows: T[], key: (row: T) => string) =>
	rows.toSorted((a, b) => key(a).localeCompare(key(b)));

const names = (body: unknown) =>
	(body as { profile: { name: string } }[]).map((row) => row.profile.name);

describe("GET /", () => {
	it("reports the service is up", async () => {
		const { get } = createApi();
		expect(await get("/")).toEqual({
			status: 200,
			body: { status: "ok", version: "1.0.0", timestamp: expect.any(String) },
		});
	});
});

describe("GET /v1/heroes/list", () => {
	it("returns every row of the hero list", async () => {
		const { get } = createApi();
		const { status, body } = await get("/v1/heroes/list");
		expect(status).toBe(200);
		expect(byId(body as { id: number }[])).toEqual(byId(HEROES.map(listRow) as { id: number }[]));
	});
});

describe("GET /v1/heroes", () => {
	it("returns profiles and metas ordered by name", async () => {
		const { get } = createApi();
		const { status, body } = await get("/v1/heroes?limit=200&include=meta");
		expect(status).toBe(200);
		expect(names(body)).toEqual([
			"Chang'e",
			"Edith",
			"Lapu-Lapu",
			"Luo Yi",
			"Popol and Kupa",
			"X.Borg",
			"Yi Sun-shin",
		]);
		expect((body as unknown[])[1]).toEqual({
			profile: profileRow(heroByUrlName("edith")),
			meta: metaRow(heroByUrlName("edith"), "overall"),
		});
	});

	it("searches by part of a name and includes matchups and graph on request", async () => {
		const { get } = createApi();
		const edith = heroByUrlName("edith");
		expect((await get("/v1/heroes?name=edi&include=matchups,graph&rank=glory")).body).toEqual([
			{
				profile: profileRow(edith),
				meta: metaRow(edith, "glory"),
				matchups: matchupRow(edith, "glory"),
				graph: graphRow(edith, "glory"),
			},
		]);
		expect(names((await get("/v1/heroes?name=yi")).body)).toEqual(["Luo Yi", "Yi Sun-shin"]);
		expect(names((await get("/v1/heroes?name=popol%20and")).body)).toEqual(["Popol and Kupa"]);
	});

	it("filters by role and rates, sorts and limits", async () => {
		const { get } = createApi();
		expect(names((await get("/v1/heroes?filter.roles=marksman&sort=-win_rate")).body)).toEqual([
			"Yi Sun-shin",
			"Edith",
			"Popol and Kupa",
		]);
		const query =
			"limit=2&sort=-win_rate&filter.min_ban_rate=0.15&filter.max_ban_rate=0.45&filter.min_win_rate=0.5&filter.max_win_rate=0.6&filter.min_pick_rate=0.02&filter.max_pick_rate=0.05";
		expect(names((await get(`/v1/heroes?${query}`)).body)).toEqual(["Yi Sun-shin", "Chang'e"]);
	});
});

describe("GET /v1/heroes/:name/:rank", () => {
	it.each(AWKWARD.flatMap((name) => RANKS.map((rank) => [name, rank] as const)))(
		"returns %s at %s",
		async (name, rank) => {
			const { get } = createApi();
			const hero = heroByUrlName(name);
			expect(await get(`/v1/heroes/${name}/${rank}`)).toEqual({
				status: 200,
				body: {
					profile: profileRow(hero),
					matchups: matchupRow(hero, rank),
					meta: metaRow(hero, rank),
					graph: graphRow(hero, rank),
				},
			});
		},
	);

	it("accepts the display name", async () => {
		const { get } = createApi();
		const { status, body } = await get("/v1/heroes/Popol%20and%20Kupa/overall");
		expect(status).toBe(200);
		expect(body).toMatchObject({ profile: { id: 94 } });
	});

	it("returns 404 for an unknown hero", async () => {
		const { get } = createApi();
		expect(await get("/v1/heroes/nobody/overall")).toEqual({
			status: 404,
			body: { error: "Hero not found" },
		});
	});
});

describe("GET /v1/heroes/assets/:name", () => {
	it.each([...AWKWARD, "Popol and Kupa"])("returns the assets of %s", async (name) => {
		const { get } = createApi();
		const profile = profileRow(HEROES.find((hero) => hero.urlName === name || hero.name === name)!);
		expect(await get(`/v1/heroes/assets/${encodeURIComponent(name)}`)).toEqual({
			status: 200,
			body: { images: profile.images, lanes: profile.lanes, roles: profile.roles },
		});
	});

	it("returns 404 for an unknown hero", async () => {
		const { get } = createApi();
		expect(await get("/v1/heroes/assets/nobody")).toEqual({
			status: 404,
			body: { error: "Hero not found" },
		});
	});
});

describe("GET /v1/heroes/meta", () => {
	it.each(RANKS)("returns every hero at %s", async (rank) => {
		const { get } = createApi();
		const { status, body } = await get(`/v1/heroes/meta?name=all&rank=${rank}`);
		expect(status).toBe(200);
		expect(byId(body as { id: number }[])).toEqual(byId(HEROES.map((hero) => metaRow(hero, rank))));
	});

	it.each(AWKWARD)("returns the meta of %s", async (name) => {
		const { get } = createApi();
		expect(await get(`/v1/heroes/meta?name=${encodeURIComponent(name)}`)).toEqual({
			status: 200,
			body: [metaRow(heroByUrlName(name), "overall")],
		});
	});

	it("returns an empty list for an unknown hero and 400 without a name", async () => {
		const { get } = createApi();
		expect(await get("/v1/heroes/meta?name=nobody")).toEqual({ status: 200, body: [] });
		expect(await get("/v1/heroes/meta")).toEqual({
			status: 400,
			body: { error: "name is required" },
		});
	});
});

describe("GET /v1/heroes/table", () => {
	it.each(RANKS)("returns every profile with its %s meta", async (rank) => {
		const { get } = createApi();
		const { status, body } = await get(`/v1/heroes/table?rank=${rank}`);
		expect(status).toBe(200);
		const rows = body as { profile: { id: number } }[];
		expect(rows.toSorted((a, b) => a.profile.id - b.profile.id)).toEqual(
			byId(HEROES.map(profileRow)).map((profile) => ({
				profile,
				meta: metaRow(heroByUrlName(profile.url_name), rank),
			})),
		);
	});
});

describe("GET /v1/heroes/quadrant_data", () => {
	it.each(RANKS)("returns one point per hero at %s", async (rank) => {
		const { get } = createApi();
		const { status, body } = await get(`/v1/heroes/quadrant_data?rank=${rank}`);
		expect(status).toBe(200);
		expect(byText(body as { name: string }[], (row) => row.name)).toEqual(
			byText(
				HEROES.map((hero) => {
					const profile = profileRow(hero);
					const meta = metaRow(hero, rank);
					return {
						name: profile.name,
						roles: profile.roles,
						images: profile.images,
						winRate: meta.win_rate,
						pickRate: meta.pick_rate,
						banRate: meta.ban_rate,
					};
				}),
				(row) => row.name,
			),
		);
	});
});

describe("GET /v1/heroes/stats_by_role", () => {
	it("averages the rates of each role", async () => {
		const { get } = createApi();
		const { status, body } = await get("/v1/heroes/stats_by_role?rank=overall");
		expect(status).toBe(200);
		const rows = (body as { data: { role: string }[] }).data;
		const roles = [...new Set<string>(HEROES.flatMap((hero) => hero.roles))].sort();
		const expected = roles.map((role) => {
			const metas = HEROES.filter((hero) => (hero.roles as readonly string[]).includes(role)).map(
				(hero) => metaRow(hero, RANK_LABEL[101]),
			);
			const average = (rate: "pick_rate" | "ban_rate" | "win_rate") =>
				expect.closeTo(metas.reduce((sum, meta) => sum + meta[rate], 0) / metas.length, 5);
			return {
				rank: RANK_LABEL[101],
				role,
				averageWinRate: average("win_rate"),
				averageBanRate: average("ban_rate"),
				averagePickRate: average("pick_rate"),
				heroCount: String(metas.length),
			};
		});
		expect(byText(rows, (row) => row.role)).toEqual(expected);
	});
});

describe("GET /v1/wikis", () => {
	it("lists the lores without their text", async () => {
		const { get } = createApi();
		const { status, body } = await get("/v1/wikis");
		expect(status).toBe(200);
		expect(byText(body as { hero: string }[], (row) => row.hero)).toEqual(
			byText(
				LORES.map(({ hero, urlName, metadata, lastUpdated }) => ({
					hero,
					urlName,
					metadata,
					lastUpdated,
				})),
				(row) => row.hero,
			),
		);
	});

	it.each(LORES)("returns the lore of $hero", async (lore) => {
		const { get } = createApi();
		expect(await get(`/v1/wikis/${lore.urlName}`)).toEqual({ status: 200, body: lore });
	});

	it("returns 400 for a blank name", async () => {
		const { get } = createApi();
		expect(await get("/v1/wikis/%20")).toEqual({
			status: 400,
			body: { error: "Hero name is required" },
		});
	});
});

describe("GET /v1/community/posts", () => {
	it("returns the posts that are not stickied", async () => {
		const post = { id: "a", title: "T", author: "u", permalink: "/r/a", domain: "self.x" };
		network.use((request) =>
			request.url === "https://www.reddit.com/r/MobileLegendsGame/hot.json"
				? Response.json({
						data: {
							children: [{ data: { ...post, stickied: true } }, { data: { ...post, id: "b" } }],
						},
					})
				: null,
		);
		const { get } = createApi();
		const { status, body } = await get("/v1/community/posts?type=hot");
		expect(status).toBe(200);
		expect(body).toMatchObject({ posts: [{ id: "b", title: "T", postType: "link" }] });
		expect((body as { posts: unknown[] }).posts).toHaveLength(1);
	});

	it("returns no posts for an unknown type", async () => {
		const { get } = createApi();
		expect(await get("/v1/community/posts?type=nope")).toEqual({
			status: 200,
			body: { posts: [] },
		});
	});
});
