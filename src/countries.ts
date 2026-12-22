import data from "../data/countries.json";
import type { CountryAlpha3, CountryCode, CountryNumeric } from "./codes";
import { rank } from "./internal/search";
import { lazy } from "./internal/util";
import type { AnyCountryCode, Country, SearchOptions } from "./type";

/** Every ISO 3166-1 country (249), sorted by alpha-2 code. */
export const countries = data as readonly Country[];

/** Every alpha-2 code, e.g. for a `<select>` or a validator. */
export const countryCodes: readonly CountryCode[] =
	/* @__PURE__ */ countries.map((c) => c.code);

// alpha-2, alpha-3 and numeric never collide, so one map serves all three.
const index = /* @__PURE__ */ lazy(() => {
	const map = new Map<string, Country>();
	for (const c of countries) {
		map.set(c.code, c);
		map.set(c.alpha3, c);
		map.set(c.numeric, c);
	}
	return map;
});

const codeSet = /* @__PURE__ */ lazy(() => new Set<string>(countryCodes));

/** Narrow `unknown` to a valid ISO 3166-1 alpha-2 code (uppercase). */
export function isCountryCode(value: unknown): value is CountryCode {
	return typeof value === "string" && codeSet().has(value);
}

/**
 * Look a country up by alpha-2, alpha-3 or numeric code. Case-insensitive.
 * Known literals return `Country`, any other string returns `Country | undefined`.
 */
export function getCountry(code: AnyCountryCode): Country;
export function getCountry(
	code: string | null | undefined,
): Country | undefined;
export function getCountry(code: string | null | undefined) {
	return code ? index().get(code.toUpperCase()) : undefined;
}

/** Find countries by code, name, native name or capital. Best match first. */
export function searchCountries(
	query: string,
	{ limit }: SearchOptions = {},
): Country[] {
	return rank(
		countries,
		query,
		(c) => [c.code, c.alpha3, c.name, c.nativeName, c.capital, c.numeric],
		limit,
	);
}

/** Convert between the three ISO 3166-1 formats. */
export function toAlpha2(code: AnyCountryCode): CountryCode;
export function toAlpha2(code: string): CountryCode | undefined;
export function toAlpha2(code: string) {
	return getCountry(code)?.code;
}

export function toAlpha3(code: AnyCountryCode): CountryAlpha3;
export function toAlpha3(code: string): CountryAlpha3 | undefined;
export function toAlpha3(code: string) {
	return getCountry(code)?.alpha3;
}

export function toNumeric(code: AnyCountryCode): CountryNumeric;
export function toNumeric(code: string): CountryNumeric | undefined;
export function toNumeric(code: string) {
	return getCountry(code)?.numeric;
}
