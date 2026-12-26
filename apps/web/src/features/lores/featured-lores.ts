type RankedLore = { urlName: string; metadata: { epicnessScore: number } };

export const pickLoreOfTheDay = <T>(wikis: readonly T[], day: number): T | null => {
	if (wikis.length === 0) return null;
	return wikis[day % wikis.length];
};

export const pickFeaturedLores = <T extends RankedLore>(wikis: readonly T[], day: number): T[] => {
	if (wikis.length === 0) return [];
	const loreOfTheDay = pickLoreOfTheDay(wikis, day);
	const featured: T[] = [];
	const seen = new Set<string>(loreOfTheDay ? [loreOfTheDay.urlName] : []);

	const epicLores = [...wikis]
		.filter((wiki) => !seen.has(wiki.urlName))
		.sort((a, b) => b.metadata.epicnessScore - a.metadata.epicnessScore)
		.slice(0, 3);

	epicLores.forEach((lore) => {
		if (!seen.has(lore.urlName)) {
			featured.push(lore);
			seen.add(lore.urlName);
		}
	});

	const start = day + featured.length;
	for (let step = 0; step < wikis.length && featured.length < 5; step++) {
		const candidate = wikis[(start + step) % wikis.length];
		if (!seen.has(candidate.urlName)) {
			featured.push(candidate);
			seen.add(candidate.urlName);
		}
	}

	return featured;
};
