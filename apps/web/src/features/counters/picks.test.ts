import { describe, expect, it } from "vitest";
import { formatPicks, MAX_ENEMIES, parsePicks, searchHeroes, togglePick } from "./picks";

const hero = (name: string, urlName = name.toLowerCase()) => ({ name, urlName });

const change = hero("Chang'e");
const xborg = hero("X.Borg");
const popol = hero("Popol and Kupa", "popol_and_kupa");
const roster = [change, xborg, popol, hero("Aulus"), hero("Layla"), hero("Miya"), hero("Lancelot")];

const picked = (param: unknown) => parsePicks(roster, param).map((entry) => entry.name);

describe("parsePicks", () => {
	it("keeps the order of the URL", () => {
		expect(picked("miya,layla")).toEqual(["Miya", "Layla"]);
	});

	it.each(["chang'e,x.borg", "chang_e,x_borg", "CHANG'E, X.Borg"])("reads %s", (param) => {
		expect(picked(param)).toEqual(["Chang'e", "X.Borg"]);
	});

	it("drops unknown names and repeats", () => {
		expect(picked("nobody,miya,,Miya,layla")).toEqual(["Miya", "Layla"]);
	});

	it(`ignores picks after the first ${MAX_ENEMIES} good ones`, () => {
		expect(picked("nobody,miya,layla,aulus,lancelot,x.borg,chang'e")).toEqual([
			"Miya",
			"Layla",
			"Aulus",
			"Lancelot",
			"X.Borg",
		]);
	});

	it.each([undefined, null, "", 1, {}])("picks nobody for %s", (param) => {
		expect(picked(param)).toEqual([]);
	});

	it("reads a repeated param", () => {
		expect(picked(["miya", "layla"])).toEqual(["Miya", "Layla"]);
	});
});

describe("formatPicks", () => {
	it("round trips through the URL", () => {
		expect(formatPicks([change, popol])).toBe("chang'e,popol_and_kupa");
		expect(picked(formatPicks([change, popol]))).toEqual(["Chang'e", "Popol and Kupa"]);
	});

	it("leaves the param out with no picks", () => {
		expect(formatPicks([])).toBeUndefined();
	});
});

describe("togglePick", () => {
	it("adds a hero and removes a picked one", () => {
		expect(togglePick([change], xborg)).toEqual([change, xborg]);
		expect(togglePick([change, xborg], change)).toEqual([xborg]);
	});

	it(`adds nothing past ${MAX_ENEMIES}`, () => {
		const full = roster.slice(0, MAX_ENEMIES);

		expect(togglePick(full, roster[MAX_ENEMIES])).toEqual(full);
	});
});

describe("searchHeroes", () => {
	const found = (query: string) => searchHeroes(roster, query).map((entry) => entry.name);

	it("puts names that start with the query first", () => {
		expect(found("la")).toEqual(["Layla", "Lancelot", "Popol and Kupa"]);
		expect(found("l")).toEqual(["Layla", "Lancelot", "Popol and Kupa", "Aulus"]);
	});

	it.each([
		["change", "Chang'e"],
		["xbo", "X.Borg"],
		["popolandk", "Popol and Kupa"],
		["  MIY ", "Miya"],
	])("finds %s without punctuation or capitals", (query, name) => {
		expect(found(query)).toEqual([name]);
	});

	it("returns everyone for an empty query and nobody for a miss", () => {
		expect(found("  ")).toEqual(roster.map((entry) => entry.name));
		expect(found("zzz")).toEqual([]);
	});
});
