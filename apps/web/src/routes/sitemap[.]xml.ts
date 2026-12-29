import { createFileRoute } from "@tanstack/react-router";
import { escapeXml } from "@/lib/escape-xml";
import { ALL_HEROES_LIMIT, makeUrl } from "@/lib/utils.api";

const BASE_URL = "https://loreofdawn.com";

type SitemapEntry = {
	url: string;
	lastModified?: string;
	changeFrequency: "daily" | "weekly" | "monthly";
	priority: number;
};

type HeroBasic = {
	profile: {
		name: string;
		url_name: string;
		updatedAt: number;
	};
	meta?: { updatedAt: number };
};

type WikiBasic = {
	urlName: string;
	lastUpdated: number | null;
	metadata: { updatedAt?: number };
};

const latest = (times: Array<number | null | undefined>) => {
	const newest = times.reduce<number>((max, time) => Math.max(max, time ?? 0), 0);
	return newest ? new Date(newest).toISOString() : undefined;
};

const heroTimes = ({ profile, meta }: HeroBasic) => [profile.updatedAt, meta?.updatedAt];
const wikiTimes = ({ lastUpdated, metadata }: WikiBasic) => [lastUpdated, metadata.updatedAt];

const toXml = (entries: SitemapEntry[]) =>
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
	.map(
		(entry) => `<url>
<loc>${escapeXml(entry.url)}</loc>${
			entry.lastModified ? `\n<lastmod>${escapeXml(entry.lastModified)}</lastmod>` : ""
		}
<changefreq>${escapeXml(entry.changeFrequency)}</changefreq>
<priority>${escapeXml(String(entry.priority))}</priority>
</url>`,
	)
	.join("\n")}
</urlset>
`;

async function buildSitemap() {
	let heroes: HeroBasic[] = [];
	try {
		const heroResponse = await fetch(makeUrl(`/v1/heroes?limit=${ALL_HEROES_LIMIT}`));
		if (heroResponse.ok) heroes = (await heroResponse.json()) as HeroBasic[];
	} catch (error) {
		console.error("Failed to fetch heroes for sitemap:", error);
	}

	let wikis: WikiBasic[] = [];
	try {
		const wikiResponse = await fetch(makeUrl("/v1/wikis"));
		if (wikiResponse.ok) wikis = (await wikiResponse.json()) as WikiBasic[];
	} catch (error) {
		console.error("Failed to fetch wikis for sitemap:", error);
	}

	const statsUpdated = latest(heroes.flatMap(heroTimes));
	const loresUpdated = latest(wikis.flatMap(wikiTimes));

	const staticPages: SitemapEntry[] = [
		{ url: BASE_URL, lastModified: statsUpdated, changeFrequency: "daily", priority: 1 },
		{
			url: `${BASE_URL}/heroes`,
			lastModified: statsUpdated,
			changeFrequency: "daily",
			priority: 0.9,
		},
		{
			url: `${BASE_URL}/lores`,
			lastModified: loresUpdated,
			changeFrequency: "daily",
			priority: 0.9,
		},
		{
			url: `${BASE_URL}/meta`,
			lastModified: statsUpdated,
			changeFrequency: "daily",
			priority: 0.9,
		},
		{
			url: `${BASE_URL}/tier-list`,
			lastModified: statsUpdated,
			changeFrequency: "daily",
			priority: 0.9,
		},
		{
			url: `${BASE_URL}/counters`,
			lastModified: statsUpdated,
			changeFrequency: "daily",
			priority: 0.9,
		},
		{
			url: `${BASE_URL}/stats`,
			lastModified: statsUpdated,
			changeFrequency: "daily",
			priority: 0.8,
		},
	];

	const heroPages: SitemapEntry[] = heroes.map((hero) => ({
		url: `${BASE_URL}/heroes/${hero.profile.url_name}`,
		lastModified: latest(heroTimes(hero)),
		changeFrequency: "weekly",
		priority: 0.7,
	}));

	const lorePages: SitemapEntry[] = wikis.map((wiki) => ({
		url: `${BASE_URL}/lores/${wiki.urlName}`,
		lastModified: latest(wikiTimes(wiki)),
		changeFrequency: "monthly",
		priority: 0.6,
	}));

	return [...staticPages, ...heroPages, ...lorePages];
}

export const Route = createFileRoute("/sitemap.xml")({
	server: {
		handlers: {
			GET: async () =>
				new Response(toXml(await buildSitemap()), {
					headers: {
						"Content-Type": "application/xml",
						"Cache-Control": "public, max-age=3600",
					},
				}),
		},
	},
});
