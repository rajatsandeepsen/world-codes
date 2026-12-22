import type {
	CountryAlpha3,
	CountryCode,
	CountryNumeric,
	CurrencyCode,
	CurrencyNumeric,
	LanguageCode,
	PhoneCode,
} from "./codes";

export type {
	CountryAlpha3,
	CountryCode,
	CountryNumeric,
	CurrencyCode,
	CurrencyNumeric,
	LanguageCode,
	PhoneCode,
};

/** Any of the three ISO 3166-1 representations of a country. */
export type AnyCountryCode = CountryCode | CountryAlpha3 | CountryNumeric;

export type Continent =
	| "Africa"
	| "Antarctica"
	| "Asia"
	| "Europe"
	| "North America"
	| "Oceania"
	| "South America";

/** ISO 3166-1. The root of every other code in this package. */
export interface Country {
	/** ISO 3166-1 alpha-2, e.g. `"IN"` */
	code: CountryCode;
	/** ISO 3166-1 alpha-3, e.g. `"IND"` */
	alpha3: CountryAlpha3;
	/** ISO 3166-1 numeric (zero-padded string), e.g. `"356"` */
	numeric: CountryNumeric;
	/** English short name, e.g. `"India"` */
	name: string;
	/** Name in the country's own language, e.g. `"भारत"` */
	nativeName?: string;
	/** Flag emoji, e.g. `"🇮🇳"` */
	flag: string;
	capital?: string;
	continent: Continent;
	/** ISO 4217 codes of the legal tender today, main one first */
	currencies: CurrencyCode[];
	/** E.164 country calling codes (digits only), e.g. `["91"]` */
	phones: PhoneCode[];
	/** BCP 47 tags of the official / de facto official languages, most spoken first */
	languages: LanguageCode[];
	/** BCP 47 tags of other widely spoken or regionally official languages */
	otherLanguages: LanguageCode[];
}

export type CurrencyType = "fiat" | "fund" | "metal" | "special";

/** ISO 4217 */
export interface Currency {
	/** e.g. `"INR"` */
	code: CurrencyCode;
	/** e.g. `"356"` */
	numeric: CurrencyNumeric;
	/** English name, e.g. `"Indian Rupee"` */
	name: string;
	/** Symbol as shown in English, e.g. `"CA$"`, `"₹"`. Falls back to the code. */
	symbol: string;
	/** Short symbol when it differs, e.g. `"$"` for CAD */
	narrowSymbol?: string;
	/** ISO 4217 minor units (decimal places) */
	digits: number;
	/** `fiat` = real money. `fund`, `metal` and `special` are ISO codes that are not legal tender. */
	type: CurrencyType;
}

/** BCP 47 language tag: a language subtag (`"hi"`) or language-script (`"zh-Hant"`). */
export interface Language {
	code: LanguageCode;
	/** English name, e.g. `"Hindi"` */
	name: string;
	/** Name in that language, e.g. `"हिन्दी"`. Missing when no source has it. */
	nativeName?: string;
	direction: "ltr" | "rtl";
}

/** E.164 country calling code */
export interface Phone {
	/** Digits only, e.g. `"91"` */
	code: PhoneCode;
	/** e.g. `"+91"` */
	dial: `+${PhoneCode}`;
	/** e.g. `"India"`. Shared codes use a zone name, e.g. `"North America (NANP)"` */
	name: string;
	/** Country that owns the code. Shared codes (`+1`, `+7`, ...) have many countries, this is the main one. */
	main: CountryCode;
}

export interface SearchOptions {
	/** Max results. Default: no limit */
	limit?: number;
}

/** A parsed BCP 47 tag. Only the parts this package knows about. */
export interface ParsedLocale {
	language: string;
	script?: string;
	region?: string;
}

/** A country with every code resolved into full records. */
export interface CountryDetails
	extends Omit<
		Country,
		"currencies" | "phones" | "languages" | "otherLanguages"
	> {
	currencies: Currency[];
	phones: Phone[];
	languages: Language[];
	otherLanguages: Language[];
}

export interface PhoneMatch {
	phone: Phone;
	/** Digits after the calling code */
	national: string;
}
