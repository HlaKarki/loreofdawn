import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

// The form the API writes to `url_name`, for the payloads that only carry a hero's name.
export const toUrlName = (name: string) => name.trim().toLowerCase().replaceAll(" ", "_");

// The API folds a requested name this way, so `chang_e` and `chang'e` are one hero.
export const foldName = (name: string) =>
	name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_");

const LOCALE = "en-US";

const MINOR_WORDS = new Set([
	"a",
	"an",
	"the",
	"and",
	"but",
	"or",
	"nor",
	"for",
	"so",
	"yet",
	"at",
	"by",
	"in",
	"of",
	"on",
	"to",
	"up",
	"via",
	"vs",
	"with",
	"as",
	"per",
	"from",
]);

const UPPER_WORDS = ["API", "MLBB", "AI", "ID"];

const capitalize = (w: string) =>
	w.charAt(0).toLocaleUpperCase(LOCALE) + w.slice(1).toLocaleLowerCase(LOCALE);

const capitalizeParts = (w: string) => w.split("-").map(capitalize).join("-");

export function tidyLabel(s: string): string {
	const text = s.replace(/_/g, " ").replace(/\s+/g, " ").trim();
	const words = text.split(" ");

	return words
		.map((raw, idx) => {
			const lowered = raw.toLocaleLowerCase(LOCALE);

			const upper = UPPER_WORDS.find((word) => word.toLocaleLowerCase(LOCALE) === lowered);
			if (upper) return upper;

			if (/^[A-Z0-9]{2,}$/.test(raw)) return raw;

			const isInner = idx > 0 && idx < words.length - 1;
			if (isInner && MINOR_WORDS.has(lowered)) return lowered;

			return capitalizeParts(raw);
		})
		.join(" ");
}
