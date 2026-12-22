/**
 * Regioned BCP 47 tags: `ml-IN`, `en-IN`, `zh-Hant-TW`.
 *
 * A locale is a language *used in* a country, so the list is derived from
 * `Country.languages` + `Country.otherLanguages`. There is no extra data file.
 * Importing this module loads countries and languages, nothing else.
 */
import type { LocaleCode } from "./codes";
import { countries, getCountry } from "./countries";
import { rank } from "./internal/search";
import { lazy } from "./internal/util";
import { getLanguage } from "./languages";
import type { Country, Locale, SearchOptions } from "./type";
import { parseLocale } from "./utils";

function buildLocales(): Locale[] {
	const make = (country: Country, tag: string, primary: boolean) => {
		const language = getLanguage(tag);
		return language
			? [
					{
						code: `${tag}-${country.code}` as LocaleCode,
						name: `${language.name} (${country.name})`,
						language,
						country,
						primary,
					},
				]
			: [];
	};
	return countries
		.flatMap((c) => [
			...c.languages.flatMap((l) => make(c, l, true)),
			...c.otherLanguages.flatMap((l) => make(c, l, false)),
		])
		.sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

/**
 * Every language-in-a-country pair in the data (`hi-IN`, `en-IN`, `ml-IN`, ...), sorted by code.
 * Official and widely spoken languages only: `fr-IN` is a valid BCP 47 tag but not listed.
 */
export const locales: readonly Locale[] = /* @__PURE__ */ buildLocales();

export const localeCodes: readonly LocaleCode[] = /* @__PURE__ */ locales.map(
	(l) => l.code,
);

const index = /* @__PURE__ */ lazy(
	() => new Map<string, Locale>(locales.map((l) => [l.code, l])),
);

/** Narrow `unknown` to a listed locale, exactly as stored (`"ml-IN"`, `"zh-Hant-TW"`). */
export function isLocaleCode(value: unknown): value is LocaleCode {
	return typeof value === "string" && index().has(value);
}

/**
 * Look a locale up. Case-insensitive, accepts `_`, and resolves the usual shorthands:
 * `"en-in"` -> `en-IN`, `"zh-TW"` -> `zh-Hant-TW`, `"zh-Hans-CN"` -> `zh-CN`.
 * Known literals return `Locale`, any other string returns `Locale | undefined`.
 */
export function getLocale(code: LocaleCode): Locale;
export function getLocale(code: string | null | undefined): Locale | undefined;
export function getLocale(code: string | null | undefined) {
	if (!code) return undefined;
	const exact = index().get(code);
	if (exact) return exact;

	const parsed = parseLocale(code);
	// Only ISO alpha-2 regions: `es-419` and `en-001` are not countries.
	if (!parsed?.region || !/^[A-Z]{2}$/.test(parsed.region)) return undefined;
	const country = getCountry(parsed.region);
	if (!country) return undefined;

	const { language, script } = parsed;
	const used = [...country.languages, ...country.otherLanguages];
	const tag =
		(script && used.find((l) => l === `${language}-${script}`)) ||
		used.find((l) => l === language) ||
		// `zh-TW`: the country's own script variant is `zh-Hant`
		(!script ? used.find((l) => l.startsWith(`${language}-`)) : undefined);
	return tag ? index().get(`${tag}-${country.code}`) : undefined;
}

/** Locales of a country, official languages first. `[]` for unknown countries. */
export function getCountryLocales(country: string): Locale[] {
	const c = getCountry(country);
	if (!c) return [];
	return [...c.languages, ...c.otherLanguages].flatMap(
		(l) => index().get(`${l}-${c.code}`) ?? [],
	);
}

/**
 * Locales of a language: `getLanguageLocales("en")` -> en-US, en-GB, en-IN, ...
 * Official-language countries come first; `{ primary: true }` keeps only those.
 * Accepts locales too: `"en-US"` is treated as `"en"`.
 */
export function getLanguageLocales(
	language: string,
	{ primary = false }: { primary?: boolean } = {},
): Locale[] {
	const code = getLanguage(language)?.code;
	if (!code) return [];
	return locales
		.filter((l) => l.language.code === code && (!primary || l.primary))
		.sort((a, b) => Number(b.primary) - Number(a.primary));
}

/** Find locales by code, English name, or the language's native name. Best match first. */
export function searchLocales(
	query: string,
	{ limit }: SearchOptions = {},
): Locale[] {
	return rank(
		locales,
		query.replace(/_/g, "-"),
		(l) => [l.code, l.name, l.language.nativeName, l.country.nativeName],
		limit,
	);
}
