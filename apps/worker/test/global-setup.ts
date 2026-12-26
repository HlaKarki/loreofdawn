import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import * as schema from "@repo/database";
import postgres from "postgres";
import { resolveTestDatabaseUrl } from "./helpers/database-url";
import { READONLY_PASSWORD, READONLY_ROLE } from "./helpers/readonly-role";

// The ESM build of this module throws on a dynamic require, so load the CommonJS one.
const { generateDrizzleJson, generateMigration } = createRequire(import.meta.url)(
	"drizzle-kit/api",
) as typeof import("drizzle-kit/api");

const GRANTS = join(
	import.meta.dirname,
	"../../../packages/database/sql/readonly-user-ask-access.sql",
);

export default async function setup() {
	const client = postgres(resolveTestDatabaseUrl(process.env.TEST_DATABASE_URL), {
		max: 1,
		onnotice: () => {},
	});

	try {
		await client.unsafe("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
		// The schema's policies name this role but Drizzle treats it as existing, so create it first.
		await client.unsafe(`
			DO $$ BEGIN
				CREATE ROLE ${READONLY_ROLE} LOGIN PASSWORD '${READONLY_PASSWORD}';
			EXCEPTION WHEN duplicate_object THEN NULL;
			END $$;
		`);

		const statements = await generateMigration(
			generateDrizzleJson({}),
			generateDrizzleJson(schema),
		);
		for (const statement of statements) await client.unsafe(statement);

		await client.unsafe(await readFile(GRANTS, "utf8"));
	} finally {
		await client.end();
	}
}
