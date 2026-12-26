import { describe, expect, it } from "vitest";
import { DEFAULT_TEST_DATABASE_URL, resolveTestDatabaseUrl } from "./helpers/database-url";

describe("resolveTestDatabaseUrl", () => {
	it("defaults to the local test database", () => {
		expect(resolveTestDatabaseUrl(undefined)).toBe(DEFAULT_TEST_DATABASE_URL);
		expect(resolveTestDatabaseUrl("")).toBe(DEFAULT_TEST_DATABASE_URL);
	});

	it.each([
		"postgres://postgres@127.0.0.1:54329/loreofdawn_test",
		"postgresql://someone@localhost/other_test",
	])("accepts %s", (url) => {
		expect(resolveTestDatabaseUrl(url)).toBe(url);
	});

	it.each([
		"postgres://app:secret@db.example.com:5432/loreofdawn_test",
		"postgres://app:secret@aws.connect.psdb.cloud/loreofdawn_test?sslmode=require",
		"postgres://app:secret@10.0.0.5:5432/loreofdawn_test",
		"postgres://app:secret@127.0.0.1.example.com/loreofdawn_test",
		"postgres://app:secret@localhost.example.com/loreofdawn_test",
		// postgres.js reads the host after the first @, so this one would leave the machine.
		"postgres://app@db.example.com,x@127.0.0.1/loreofdawn_test",
		"postgres://app:secret@127.0.0.1,db.example.com/loreofdawn_test",
		"postgres://app:secret@127.0.0.1/loreofdawn_test?host=db.example.com",
		"postgres://app:secret@127.0.0.1:54329/loreofdawn",
		"not a url",
	])("refuses %s", (url) => {
		expect(() => resolveTestDatabaseUrl(url)).toThrow("Refusing to connect");
	});
});
