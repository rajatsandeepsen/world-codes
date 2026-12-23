<a href="https://github.com/rajatsandeepsen/world-codes">
	<picture>
		<source srcset="./cover.png" type="image/png">
		<img src="https://github.com/rajatsandeepsen/world-codes/blob/main/cover.png?raw=true" alt="cover">
	</picture>
</a>

# world-codes

One package for every code the world runs on.

Country, currency, phone, language and domain (TLD) codes with names, flags and cross-lookups. Country is the root, so you can hop from any code to any other. Strictly typed, tree-shakable, no dependencies.

| Dataset    | Standard            | Records |
| ---------- | ------------------- | ------- |
| Countries  | ISO 3166-1          | 249     |
| Currencies | ISO 4217            | 178     |
| Phones     | E.164 calling codes | 204     |
| Languages  | IETF BCP 47         | 513     |
| TLDs       | IANA ccTLDs         | 303     |

```bash
npm i world-codes
```

## Country

```ts
import { getCountry, countries, countryCodes } from "world-codes";

getCountry("IN"); // alpha-2, alpha-3 ("IND") or numeric ("356"), any case
// {
//   code: "IN", alpha3: "IND", numeric: "356",
//   name: "India", nativeName: "भारत", flag: "🇮🇳",
//   capital: "New Delhi", continent: "Asia",
//   currencies: ["INR"], phones: ["91"],
//   languages: ["hi", "en"],            // official
//   otherLanguages: ["bn", "te", ...],  // also spoken
// }

getCountry("ZZ"); // undefined
countries; // Country[]
countryCodes; // ["AD", "AE", ...]
```

## Currency

```ts
import { getCurrency } from "world-codes";

getCurrency("INR"); // or numeric: getCurrency("356")
// { code: "INR", numeric: "356", name: "Indian Rupee", symbol: "₹", digits: 2, type: "fiat", main: "IN" }

getCurrency("CAD").symbol; // "CA$"
getCurrency("CAD").narrowSymbol; // "$"
```

`type` is `"fiat" | "fund" | "metal" | "special"`. Filter on `"fiat"` for a currency picker.

`main` is the country that issues the currency, like `Phone.main`. Many currencies are shared (`USD` has 20 countries, `EUR` 36), so use it to pick one flag: `USD` is `US`, `EUR` is `DE` (the ECB is in Frankfurt). Metals and special codes (`XAU`, `XXX`) have none.

## Phone

```ts
import { getPhone, parsePhone } from "world-codes";

getPhone("+91"); // or "91" or 91
// { code: "91", dial: "+91", name: "India", main: "IN" }

parsePhone("+91 98765-43210");
// { phone: { code: "91", ... }, national: "9876543210" }
```

Number lengths differ by country, so they live on the country: `phoneLengths` is every valid length of a fixed-line or mobile number after the calling code, without the trunk prefix.

```ts
import { getCountry, isPossiblePhone } from "world-codes";

getCountry("IN").phoneLengths; // [10]
getCountry("GB").phoneLengths; // [9, 10]
getCountry("DE").phoneLengths; // [5, 6, 7, ... 15]

isPossiblePhone("+91 98765 43210"); // true
isPossiblePhone("+91 98765"); // false
isPossiblePhone("+44 207183875", "GG"); // false: Guernsey numbers are 10 digits
```

> Only the length is checked. It does not know area codes or whether a number is assigned. Toll-free, premium and short codes are not counted. `phoneLengths` is `[]` for AQ, BV, GS, HM, PN, TF and UM.

## Language

```ts
import { getLanguage } from "world-codes";

getLanguage("hi");
// { code: "hi", name: "Hindi", nativeName: "हिन्दी", direction: "ltr" }

getLanguage("en-US"); // English (locales fall back to the language)
getLanguage("zh-Hant-TW"); // Traditional Chinese
```

## Locale

A language used in a country: `ml-IN`, `en-IN`, `zh-Hant-TW`.

```ts
import { getLocale, getCountryLocales, getLanguageLocales } from "world-codes";

getLocale("ml-IN");
// { code: "ml-IN", name: "Malayalam (India)", language: {...}, country: {...}, primary: false }

getLocale("en-in"); // case and "_" don't matter
getLocale("zh-TW").code; // "zh-Hant-TW" (uses the country's own script)
getLocale("fr-IN"); // undefined: a valid tag, but not a language India lists

getCountryLocales("IN"); // hi-IN, en-IN, then bn-IN, te-IN, ml-IN, ...
getLanguageLocales("en"); // en-US, en-GB, en-IN, ... (official countries first)
getLanguageLocales("en", { primary: true }); // only where English is official
```

`primary` is `true` when the language is official in that country. There are 1,037 locales: every language a country lists, joined with its code. `new Intl.NumberFormat(getLocale("en-IN").code)` works with all of them.

## TLD

```ts
import { getTld, parseTld } from "world-codes";

getTld(".in"); // or "in" or ".IN"
// { code: "in", domain: ".in", country: "IN", idn: false }

getTld(".भारत"); // internationalized domains work too, in Unicode or punycode
// { code: "xn--h2brj9c", domain: ".भारत", country: "IN", idn: true }

getTld(".uk").country; // "GB"

parseTld("https://shop.example.co.in/cart"); // .in
parseTld("me@example.co.uk"); // .uk
parseTld("example.com"); // undefined (generic TLDs are not country codes)
```

Only country-code TLDs from the IANA root zone are included. `.eu`, `.su` and `.ac` are not ISO countries, so they are left out. Five countries have no TLD at all (BL, BQ, EH, MF, UM).

## Jump between codes

```ts
import {
	getCountryDetails,
	getCountryCurrencies,
	getCountryLanguages,
	getCurrencyCountries,
	getLanguageCountries,
	getCountryTlds,
	getPhoneCountries,
	getTldCountry,
	findCountryByPhone,
	findCountryByDomain,
} from "world-codes";

// country -> everything, fully resolved
getCountryDetails("IN").currencies[0].name; // "Indian Rupee"
getCountryDetails("IN").languages[0].name; // "Hindi"

// country -> one thing
getCountryCurrencies("PA"); // [PAB, USD]
getCountryLanguages("CH").primary; // German, Swiss German, French, Italian
getCountryTlds("IN"); // .in, then .भारत, .இந்தியா, ...

// ... -> country
getCurrencyCountries("EUR"); // 36 countries, Germany first, then A-Z
getCurrencyCountries("USD")[0].flag; // "🇺🇸", not American Samoa's
getLanguageCountries("pt", { primary: true }); // PT, BR, AO, MZ, ...
getPhoneCountries("+1"); // US first, then CA, JM, ...
findCountryByPhone("+91 98765 43210"); // { country: India, phone, national, candidates }
getTldCountry(".uk"); // United Kingdom
findCountryByDomain("https://shop.example.co.in"); // { country: India, tld: .in }
```

> Shared codes (`+1`, `+7`, `+44`, ...) resolve to the main country. Area codes are not looked at. `candidates` lists everyone sharing the code.

## Search

Case and diacritic insensitive. Matches codes first, then names. Best match first.

```ts
import {
	searchCountries,
	searchCurrencies,
	searchLanguages,
	searchLocales,
	searchPhones,
	searchTlds,
	search,
} from "world-codes";

searchCountries("deutschland")[0].code; // "DE"
searchCountries("cote d")[0].name; // "Côte d'Ivoire"
searchCurrencies("₹")[0].code; // "INR"
searchLanguages("español")[0].code; // "es"
searchLocales("malayalam")[0].code; // "ml-IN" (or ml-AE, ml-BH, ...)
searchPhones("+44")[0].name; // "United Kingdom"
searchTlds("भारत")[0].country; // "IN"
searchCountries("land", { limit: 5 });

search("rupee"); // { countries, currencies, languages, phones, tlds }
```

## Convert

```ts
import { toAlpha2, toAlpha3, toNumeric } from "world-codes";

toAlpha3("IN"); // "IND"
toNumeric("USA"); // "840"
toAlpha2("356"); // "IN"
```

## Utilities

No data loaded, safe to import anywhere.

```ts
import {
	isE164,
	normalizeE164,
	e164Regex,
	isBcp47,
	parseLocale,
	toLocale,
	countryToFlag,
	flagToCountry,
	isFlagEmoji,
	alpha2Regex,
	alpha3Regex,
	currencyCodeRegex,
} from "world-codes/utils";

isE164("+919876543210"); // true
normalizeE164("0091 (98765) 43210"); // "+919876543210"

countryToFlag("JP"); // "🇯🇵"
flagToCountry("🇯🇵"); // "JP"

isBcp47("zh-Hant-TW"); // true
parseLocale("zh_hant_tw"); // { language: "zh", script: "Hant", region: "TW" }
toLocale("hi", "IN"); // "hi-IN"
```

Also exported: `callingCodeRegex`, `countryNumericRegex`, `bcp47Regex`, `flagEmojiRegex`.

## Guards

```ts
import {
	isCountryCode,
	isCurrencyCode,
	isLanguageCode,
	isPhoneCode,
} from "world-codes";

const input: unknown = "IN";
if (isCountryCode(input)) {
	input; // CountryCode
}
```

## Types

Every code is a string-literal union, so typos fail at compile time.

```ts
import type {
	Country,
	CountryCode,
	CurrencyCode,
	LanguageCode,
	LocaleCode,
	PhoneCode,
	TldCode,
} from "world-codes";

const code: CountryCode = "XX"; // error

getCountry("IN").name; // no "possibly undefined": known literals always resolve
getCountry(userInput).name; // error: userInput is a string, may be undefined
```

## Small bundles

Importing one function only ships the data it needs.

```ts
import { getCurrency } from "world-codes"; // ~4 kB gzip, no country or language data
import { isE164 } from "world-codes"; // ~100 B
```

Each module is also its own entry: `world-codes/countries`, `/currencies`, `/phones`, `/languages`, `/locales`, `/tlds`, `/relations`, `/search`, `/utils`, `/type`.

Everything under "Jump between codes" and `search()` touches several datasets, so it loads them all (~29 kB gzip).

## Raw JSON

The data is plain JSON, usable from any language or build step.

```ts
import countries from "world-codes/data/countries.json";
import currencies from "world-codes/data/currencies.json";
import phones from "world-codes/data/phones.json";
import languages from "world-codes/data/languages.json";
import tlds from "world-codes/data/tlds.json";
```

## Contributing

See [AGENTS.md](./AGENTS.md).
