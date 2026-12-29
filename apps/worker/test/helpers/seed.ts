import type {
	heroesListTable,
	heroGraphDataTable,
	heroMatchupTable,
	heroMetaDataTable,
	heroProfileTable,
	usersTable,
	wikisTable,
} from "@repo/database";
import { RANK_IDS, type RankId } from "@repo/utils";
import { type Credits, toCreditColumns } from "../../src/services/credits";
import { NEW_USER_TIER } from "../../src/services/users.service";

export function userRow(clerkUserId: string, credits: Credits): typeof usersTable.$inferInsert {
	return {
		clerk_user_id: clerkUserId,
		name: "Test",
		imageUrl: "https://images.test/u.png",
		email: "test@example.test",
		tier: NEW_USER_TIER,
		...toCreditColumns(credits),
		createdAt: 0,
		updatedAt: 0,
	};
}

// Listed out of id and name order so a query without ORDER BY cannot look sorted by luck.
export const HEROES = [
	{ id: 111, name: "Edith", urlName: "edith", roles: ["tank", "marksman"], rates: [2, 10, 50] },
	{
		id: 30,
		name: "Yi Sun-shin",
		urlName: "yi_sun-shin",
		roles: ["assassin", "marksman"],
		rates: [4, 30, 54],
	},
	{
		id: 94,
		name: "Popol and Kupa",
		urlName: "popol_and_kupa",
		roles: ["marksman"],
		rates: [5, 40, 48],
	},
	{ id: 25, name: "Chang'e", urlName: "chang'e", roles: ["mage"], rates: [3, 20, 52] },
	{ id: 96, name: "Luo Yi", urlName: "luo_yi", roles: ["mage"], rates: [6, 50, 56] },
	{ id: 83, name: "X.Borg", urlName: "x.borg", roles: ["fighter"], rates: [1, 5, 46] },
	{ id: 19, name: "Lapu-Lapu", urlName: "lapu-lapu", roles: ["fighter"], rates: [7, 35, 44] },
] as const;

export type SeedHero = (typeof HEROES)[number];

export type HeroSeed = {
	id: number;
	name: string;
	urlName: string;
	roles: readonly string[];
	rates: readonly [number, number, number];
};

// Gives each rank its own numbers, so a response from the wrong rank shows up.
const rankStep = (rank: RankId) => RANK_IDS.indexOf(rank);

// Typed by hand, so the expected order never depends on a JS sort agreeing with the database.
export const NAMES_IN_ORDER: readonly SeedHero["name"][] = [
	"Chang'e",
	"Edith",
	"Lapu-Lapu",
	"Luo Yi",
	"Popol and Kupa",
	"X.Borg",
	"Yi Sun-shin",
];

const image = (slug: string) => `https://images.test/${slug}.png`;

export function heroByUrlName(urlName: string): SeedHero {
	const hero = HEROES.find((entry) => entry.urlName === urlName);
	if (!hero) throw new Error(`No seed hero ${urlName}`);
	return hero;
}

export function listRow(hero: HeroSeed): typeof heroesListTable.$inferInsert {
	return { id: hero.id, url_name: hero.urlName, display_name: hero.name, updatedAt: 1000 };
}

export function profileRow(hero: HeroSeed) {
	return {
		id: hero.id,
		name: hero.name,
		url_name: hero.urlName,
		createdAt: 500,
		updatedAt: 1000,
		images: {
			head: image(`${hero.id}-head`),
			head_big: image(`${hero.id}-head-big`),
			painting: image(`${hero.id}-painting`),
			smallmap: image(`${hero.id}-smallmap`),
			squarehead: image(`${hero.id}-square`),
			squarehead_big: image(`${hero.id}-square-big`),
		},
		difficulty: "50",
		skills: [
			{ cd: 8, mana: 40, description: "A skill", icon: image("skill"), name: "S", tags: [] },
		],
		lanes: [{ icon: image("lane"), title: "gold lane" }],
		roles: hero.roles.map((title) => ({ icon: image(title), title })),
		speciality: ["damage"],
		tagline: `${hero.name} tagline`,
		tale: `${hero.name} tale`,
		relation: { compatible_with: [], strong_against: [], weak_against: [] },
		source_link: null,
	} satisfies typeof heroProfileTable.$inferInsert;
}

export function metaRow(hero: HeroSeed, rank: RankId) {
	const bump = rankStep(rank);
	const [pick, ban, win] = hero.rates;
	return {
		id: hero.id,
		name: hero.name,
		url_name: hero.urlName,
		rank,
		pick_rate: (pick + bump) / 100,
		ban_rate: (ban + bump) / 100,
		win_rate: (win + bump) / 100,
		updatedAt: 1000,
	} satisfies typeof heroMetaDataTable.$inferInsert;
}

export function matchupRow(hero: HeroSeed, rank: RankId) {
	return {
		id: hero.id,
		name: hero.name,
		url_name: hero.urlName,
		rank,
		most_compatible: [],
		least_compatible: [],
		best_counter: [],
		worst_counter: [],
		updatedAt: 1000 * (1 + rankStep(rank)),
	} satisfies typeof heroMatchupTable.$inferInsert;
}

export function graphRow(hero: HeroSeed, rank: RankId) {
	const [pick, ban, win] = hero.rates;
	return {
		id: hero.id,
		name: hero.name,
		url_name: hero.urlName,
		rank,
		trend_start: "2026-01-01",
		trend_end: "2026-01-02",
		points: [
			{ date: "2026-01-01", pick_rate: pick / 100, ban_rate: ban / 100, win_rate: win / 100 },
		],
		updatedAt: 1000 * (1 + rankStep(rank)),
	} satisfies typeof heroGraphDataTable.$inferInsert;
}

export function loreRow(id: number, urlName: string) {
	return {
		id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
		hero: urlName,
		urlName,
		markdown: `# ${urlName}`,
		sections: {
			profile: { markdown: "profile" },
			story: { markdown: "story" },
			bio: { markdown: "bio" },
			abilities: [{ slot: "Passive", name: "P", cost: null, details: { markdown: "details" } }],
			trivia: [],
		},
		metadata: {
			storyType: "full_backstory",
			storyArc: "origin",
			relationships: {
				relatedHeroes: [],
				faction: null,
				allies: [],
				rivals: [],
				family: [],
				mentors: [],
				factionRole: null,
				locationTies: [],
			},
			moods: ["epic"],
			themes: ["honor"],
			hook: null,
			teaser: `${urlName} teaser`,
			openingLine: null,
			dominantColor: null,
			hasBackstory: true,
			hasSideStory: false,
			hasAbilityLore: false,
			hasTrivia: false,
			hasChapters: false,
			chapterCount: 0,
			chapterTitles: [],
			plotKeywords: [],
			characterTraits: [],
			locations: [],
			wordCount: 100 + id,
			readingTimeMinutes: 1,
			coverImage: null,
			artworkCount: 0,
			hasVoiceLines: false,
			rarityScore: 1,
			epicnessScore: 1,
			mysteryLevel: 1,
			connectionsCount: 0,
			createdAt: 500,
			updatedAt: 1000,
		},
		lastUpdated: 1000,
	} satisfies typeof wikisTable.$inferInsert;
}

export const LORES = [loreRow(1, "popol_and_kupa"), loreRow(2, "edith"), loreRow(3, "chang'e")];
