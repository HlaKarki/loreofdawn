import { createDb } from "@/db";
import { Bindings } from "@/types";
import { wikisTable } from "@repo/database";
import { asc } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { matchesName } from "@/services/name-match";

export class WikiService {
	private db: ReturnType<typeof createDb>;

	constructor(private env: Bindings) {
		this.db = createDb(env.HYPERDRIVE.connectionString);
	}

	async getHeroWiki(name: string) {
		const [response] = await this.db
			.select()
			.from(wikisTable)
			.where(matchesName(wikisTable.urlName, name))
			.limit(1);

		if (!response) {
			throw new HTTPException(404, { message: "Hero not found" });
		}

		return {
			...response,
		};
	}

	async getAllWikis() {
		const wikis = await this.db
			.select({
				hero: wikisTable.hero,
				urlName: wikisTable.urlName,
				metadata: wikisTable.metadata,
				lastUpdated: wikisTable.lastUpdated,
			})
			.from(wikisTable)
			.orderBy(asc(wikisTable.hero));

		return wikis;
	}

	async getWikiNames() {
		const wikis = await this.db
			.select({ urlName: wikisTable.urlName })
			.from(wikisTable)
			.orderBy(asc(wikisTable.urlName));

		return wikis.map((wiki) => wiki.urlName);
	}
}
