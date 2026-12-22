/**
 * Compile-time tests: `bun run check` (tsc) fails if any of these stop holding.
 * The runtime body only exists so the file is a valid test.
 */
import { strict as assert } from "node:assert";
import { it } from "node:test";
import {
	type Country,
	type CountryAlpha3,
	type CountryCode,
	type Currency,
	type CurrencyCode,
	getCountry,
	getCountryDetails,
	getCurrency,
	getLanguage,
	getLocale,
	getPhone,
	getTld,
	isCountryCode,
	type Language,
	type LanguageCode,
	type Locale,
	type LocaleCode,
	type Phone,
	type PhoneCode,
	type Tld,
	type TldCode,
	toAlpha3,
} from "../src";

type Equal<A, B> =
	(<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
		? true
		: false;
const expectType = <T>(_: T) => {};
const yes = <_T extends true>() => {};

it("types", () => {
	// codes are string literal unions, not `string`
	yes<Equal<Country["code"], CountryCode>>();
	yes<Equal<Currency["code"], CurrencyCode>>();
	yes<Equal<Language["code"], LanguageCode>>();
	yes<Equal<Phone["code"], PhoneCode>>();
	yes<Equal<Country["currencies"], CurrencyCode[]>>();
	yes<Equal<Country["phones"], PhoneCode[]>>();
	expectType<CountryCode>("IN");
	// @ts-expect-error not an ISO country code
	expectType<CountryCode>("XX");
	// @ts-expect-error currency codes are not country codes
	expectType<CountryCode>("INR" as CurrencyCode);

	// known literal -> never undefined; arbitrary string -> maybe undefined
	const known = getCountry("IN");
	const maybe = getCountry("in" as string);
	expectType<Country>(known);
	expectType<Country | undefined>(maybe);
	// @ts-expect-error may be undefined
	maybe.name;
	known.name;
	expectType<Currency>(getCurrency("INR"));
	expectType<Currency>(getCurrency("356"));
	expectType<Language>(getLanguage("zh-Hant"));
	expectType<Phone>(getPhone("+91"));
	expectType<Phone>(getPhone("91"));
	expectType<Phone | undefined>(getPhone(91));
	expectType<Country>(getCountry("IND"));
	// @ts-expect-error unknown literal that is not a code falls to the string overload
	expectType<Country>(getCountry("NOPE"));
	expectType<CountryAlpha3>(toAlpha3("US"));
	expectType<Currency>(getCountryDetails("IN").currencies[0]);

	// tlds
	yes<Equal<Tld["code"], TldCode>>();
	yes<Equal<Tld["country"], CountryCode>>();
	expectType<Tld>(getTld("in"));
	expectType<Tld>(getTld(".in"));
	expectType<Tld | undefined>(getTld(".भारत"));
	expectType<Tld[]>(getCountryDetails("IN").tlds);
	// @ts-expect-error not a country-code TLD
	expectType<TldCode>("com");

	// locales
	yes<Equal<Locale["code"], LocaleCode>>();
	expectType<Locale>(getLocale("ml-IN"));
	expectType<Locale | undefined>(getLocale("fr-IN"));
	expectType<Language>(getLocale("en-IN").language);
	expectType<Country>(getLocale("en-IN").country);
	// @ts-expect-error language alone is not a locale
	expectType<LocaleCode>("ml");
	// @ts-expect-error not listed (valid BCP 47, but nobody speaks it in India)
	expectType<LocaleCode>("fr-IN");

	yes<Equal<Currency["main"], CountryCode | undefined>>();

	// guards narrow
	const input: unknown = "IN";
	if (isCountryCode(input)) expectType<CountryCode>(input);

	// dial is a template literal
	expectType<`+${PhoneCode}`>(getPhone("91").dial);
	// @ts-expect-error missing "+"
	expectType<Phone["dial"]>("91");

	assert.ok(true);
});
