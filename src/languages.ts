import data from "../data/languages.json";
import type { LanguageCode } from "./codes";
import { rank } from "./internal/search";
import { lazy } from "./internal/util";
import type { Language, SearchOptions } from "./type";
import { parseLocale } from "./utils";

/** Every language tag we know: ISO 639-1 plus everything a country references. */
export const languages = data as readonly Language[];

export const languageCodes: readonly LanguageCode[] =
	/* @__PURE__ */ languages.map((l) => l.code);

const index = /* @__PURE__ */ lazy(
	() => new Map<string, Language>(languages.map((l) => [l.code, l])),
);

/** Narrow `unknown` to a known language tag, exactly as stored (`"en"`, `"zh-Hant"`). */
export function isLanguageCode(value: unknown): value is LanguageCode {
	return typeof value === "string" && index().has(value);
}

/**
 * Look a language up by tag. Case-insensitive, accepts `_`, and falls back from
 * a full locale to its language: `"en-US"` -> English, `"zh-Hant-TW"` -> Traditional Chinese.
 */
export function getLanguage(code: LanguageCode): Language;
export function getLanguage(
	code: string | null | undefined,
): Language | undefined;
export function getLanguage(code: string | null | undefined) {
	if (!code) return undefined;
	const exact = index().get(code);
	if (exact) return exact;
	const parsed = parseLocale(code);
	if (!parsed) return undefined;
	const { language, script } = parsed;
	return (
		(script && index().get(`${language}-${script}`)) ||
		index().get(language)
	);
}

/** Find languages by code, English name or native name. Best match first. */
export function searchLanguages(
	query: string,
	{ limit }: SearchOptions = {},
): Language[] {
	return rank(languages, query, (l) => [l.code, l.name, l.nativeName], limit);
}
