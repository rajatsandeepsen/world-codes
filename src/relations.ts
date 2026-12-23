/**
 * Cross-code lookups. A country is the root: everything hangs off its alpha-2 code.
 * Importing this file loads every dataset, import the single-purpose modules if you only need one.
 */
import type { LanguageCode, PhoneCode } from "./codes";
import { countries, getCountry } from "./countries";
import { getCurrency } from "./currencies";
import { groupBy, lazy } from "./internal/util";
import { getLanguage } from "./languages";
import { getPhone, parsePhone } from "./phones";
import { getTld, parseTld, tlds } from "./tlds";
import type {
	AnyCountryCode,
	Country,
	CountryDetails,
	Currency,
	Language,
	Phone,
	Tld,
} from "./type";

const resolve = <T>(
	codes: readonly string[],
	get: (code: string) => T | undefined,
): T[] => codes.flatMap((code) => get(code) ?? []);

// --------------------------------------------------------- country -> ...

// A TLD belongs to one country, so the link is stored on the TLD and grouped here.
// Stable sort keeps the ASCII domain (.in) ahead of its IDNs (.भारत).
const byCountry = /* @__PURE__ */ lazy(() =>
	groupBy(
		[...tlds].sort((a, b) => Number(a.idn) - Number(b.idn)),
		(t) => [t.country],
	),
);

/** Currencies a country uses today, main one first. `[]` for unknown countries. */
export function getCountryCurrencies(country: string): Currency[] {
	return resolve(getCountry(country)?.currencies ?? [], getCurrency);
}

/** Official languages (`primary`) and other widely spoken ones (`other`). */
export function getCountryLanguages(country: string): {
	primary: Language[];
	other: Language[];
} {
	const c = getCountry(country);
	return {
		primary: resolve(c?.languages ?? [], getLanguage),
		other: resolve(c?.otherLanguages ?? [], getLanguage),
	};
}

/** Calling codes of a country. `[]` for unknown countries. */
export function getCountryPhones(country: string): Phone[] {
	return resolve(getCountry(country)?.phones ?? [], getPhone);
}

/** ccTLDs of a country, the ASCII one first. `[]` for unknown countries and those without one. */
export function getCountryTlds(country: string): Tld[] {
	const code = getCountry(country)?.code;
	return code ? [...(byCountry().get(code) ?? [])] : [];
}

/** The country with every code replaced by its full record. */
export function getCountryDetails(code: AnyCountryCode): CountryDetails;
export function getCountryDetails(
	code: string | null | undefined,
): CountryDetails | undefined;
export function getCountryDetails(code: string | null | undefined) {
	const country = getCountry(code);
	if (!country) return undefined;
	const { primary, other } = getCountryLanguages(country.code);
	return {
		...country,
		currencies: getCountryCurrencies(country.code),
		phones: getCountryPhones(country.code),
		tlds: getCountryTlds(country.code),
		languages: primary,
		otherLanguages: other,
	} satisfies CountryDetails;
}

// --------------------------------------------------------- ... -> country

const byCurrency = /* @__PURE__ */ lazy(() =>
	groupBy(countries, (c) => c.currencies),
);
const byPrimaryLanguage = /* @__PURE__ */ lazy(() =>
	groupBy(countries, (c) => c.languages),
);
const byOtherLanguage = /* @__PURE__ */ lazy(() =>
	groupBy(countries, (c) => c.otherLanguages),
);
const byPhone = /* @__PURE__ */ lazy(() => groupBy(countries, (c) => c.phones));

/**
 * Countries that use a currency, the issuing country (`Currency.main`) first, the rest A-Z.
 * `getCurrencyCountries("EUR")` -> DE, AD, AT, ... and `getCurrencyCountries("USD")` -> US, AS, EC, ...
 * Use `[0]` when you need one flag for the currency.
 */
export function getCurrencyCountries(currency: string): Country[] {
	const found = getCurrency(currency);
	if (!found) return [];
	const all = byCurrency().get(found.code) ?? [];
	return [...all].sort(
		(a, b) => Number(b.code === found.main) - Number(a.code === found.main),
	);
}

/**
 * Countries where a language is spoken. Official-language countries come first.
 * Pass `{ primary: true }` for official / de facto official only.
 * Accepts locales too: `"en-US"` is treated as `"en"`.
 */
export function getLanguageCountries(
	language: string,
	{ primary = false }: { primary?: boolean } = {},
): Country[] {
	const code = getLanguage(language)?.code as LanguageCode | undefined;
	if (!code) return [];
	const official = byPrimaryLanguage().get(code) ?? [];
	return primary
		? [...official]
		: [...official, ...(byOtherLanguage().get(code) ?? [])];
}

/**
 * Countries that share a calling code, main country first.
 * `getPhoneCountries("+1")` -> US, then CA, JM, ...
 */
export function getPhoneCountries(code: string | number): Country[] {
	const phone = getPhone(code);
	if (!phone) return [];
	const all = byPhone().get(phone.code) ?? [];
	return [...all].sort(
		(a, b) => Number(b.code === phone.main) - Number(a.code === phone.main),
	);
}

/**
 * Resolve a full international number to its country.
 * Shared codes (`+1`, `+7`, `+44`, ...) resolve to the main country; every candidate is in `candidates`.
 * This does not look at area codes.
 */
export function findCountryByPhone(number: string):
	| {
			country: Country;
			phone: Phone;
			national: string;
			candidates: Country[];
	  }
	| undefined {
	const match = parsePhone(number);
	if (!match) return undefined;
	const candidates = getPhoneCountries(match.phone.code as PhoneCode);
	return { ...match, country: candidates[0], candidates };
}

/**
 * Is the national part of this international number a length its country uses?
 * `isPossiblePhone("+91 98765 43210")` -> `true`, `isPossiblePhone("+91 98765")` -> `false`.
 * Shared codes (`+1`, `+44`) pass when any country sharing the code allows the length; pass
 * `country` to check one of them (`isPossiblePhone("+44 7911 123456", "GG")`).
 * Only the length is checked: not area codes, not whether the number is assigned.
 */
export function isPossiblePhone(number: string, country?: string): boolean {
	const found = findCountryByPhone(number);
	if (!found) return false;
	let pool = found.candidates;
	if (country !== undefined) {
		const code = getCountry(country)?.code;
		pool = pool.filter((c) => c.code === code);
	}
	return pool.some((c) => c.phoneLengths.includes(found.national.length));
}

/** The country a ccTLD belongs to. Accepts `"in"`, `".in"`, `".भारत"` or `"xn--h2brj9c"`. */
export function getTldCountry(tld: string): Country | undefined {
	return getCountry(getTld(tld)?.country);
}

/**
 * Resolve a hostname, URL or email address to the country of its ccTLD.
 * `findCountryByDomain("https://shop.example.co.in/cart")` -> India.
 * Generic domains (`.com`, `.dev`) and non-country ones (`.eu`) return `undefined`.
 */
export function findCountryByDomain(
	input: string,
): { country: Country; tld: Tld } | undefined {
	const tld = parseTld(input);
	const country = tld && getCountry(tld.country);
	return tld && country ? { country, tld } : undefined;
}
