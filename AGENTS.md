# AGENTS.md

Read this first if you are picking this project up.

## The idea

**world-codes: one package for every code the world runs on.**

Today the JS ecosystem has a package per code type (countries here, currencies there, phone codes somewhere else), none of them link to each other, most ship names/flags as an afterthought, and most are big and not tree-shakable. This package fixes that:

- **One package**, one data model, consistent API.
- **Country is the root.** Every other code hangs off an ISO 3166-1 alpha-2 code, so you can go country -> currency / language / phone and back.
- **Codes carry their name, flag, symbol, native name** so a frontend can render them directly.
- **Importing one function ships only the data that function needs.**
- **Fully strictly typed**: every code is a string-literal union.
- **Zero runtime dependencies.**

## MVP scope (done)

| Dataset    | Standard   | File                   | Records |
| ---------- | ---------- | ---------------------- | ------- |
| Countries  | ISO 3166-1 | `data/countries.json`  | 249     |
| Currencies | ISO 4217   | `data/currencies.json` | 178     |
| Phones     | E.164      | `data/phones.json`     | 204     |
| Languages  | BCP 47     | `data/languages.json`  | 513     |
| TLDs       | IANA ccTLD | `data/tlds.json`       | 303     |

Later (not started): see [Ideas](#ideas-not-started).

## Golden rules

1. **`data/*.json` is the single source of truth.** Code reads it, never duplicates it. Fix wrong data by editing the JSON (then `bun run generate`), not by patching in `src/`.
2. **Country alpha-2 is the root.** Relations are stored on the country (`currencies`, `phones`, `languages`, `otherLanguages`). Reverse lookups (currency -> countries, ...) are derived at runtime, never stored twice.
3. **Tree-shakability is a feature, protect it.**
    - No work at module load. Build indexes lazily with `lazy()` from `src/internal/util.ts`.
    - Any module-level call must be annotated `/* @__PURE__ */` (see `countryCodes`).
    - `package.json` has `"sideEffects": false`. Keep it true.
    - A module imports only its own JSON. Only `relations.ts`, `search.ts` and `locales.ts` may import several datasets (`locales.ts` loads countries + languages and nothing else; `test/treeshake.test.ts` checks).
    - `test/treeshake.test.ts` bundles single imports and asserts which data lands in the output. Do not weaken it.
4. **Strict types.** Codes are generated string-literal unions in `src/codes.ts`. Lookups use overloads: a known literal returns the record, any other `string` returns `Record | undefined`. No `any`, no public `string` where a code union exists.
5. **No global types in public API.** `global.d.ts` (`Prettify`) is not shipped; do not reference it from exported types.
6. **Zero runtime deps, minimal dev deps.** Do not add data libraries to `package.json`, not even as `devDependencies`. The data is already extracted; see [Data sources](#data-sources) for where it came from.

## Layout

```
data/                 JSON, source of truth, published as-is (world-codes/data/*.json)
scripts/codegen.ts    data/*.json -> src/codes.ts (literal unions)
scripts/refresh.ts    read-only drift check: data/ vs latest upstream sources (no deps)
.github/workflows/    stage.yml: stages the npm package for approval
src/codes.ts          GENERATED. never edit
src/type.ts           public interfaces (Country, Currency, Language, Phone, ...)
src/countries.ts      countries, countryCodes, getCountry, searchCountries, isCountryCode, toAlpha2/3, toNumeric
src/currencies.ts     currencies, currencyCodes, getCurrency, searchCurrencies, isCurrencyCode
src/languages.ts      languages, languageCodes, getLanguage, searchLanguages, isLanguageCode
src/phones.ts         phones, phoneCodes, getPhone, parsePhone, searchPhones, isPhoneCode
src/tlds.ts           tlds, tldCodes, getTld, parseTld, searchTlds, isTldCode
src/locales.ts        locales, localeCodes, getLocale, getCountryLocales, getLanguageLocales, searchLocales, isLocaleCode. derived from countries + languages, no JSON of its own
src/relations.ts      cross-lookups (country <-> currency / language / phone). loads all data
src/search.ts         search() across every dataset. loads all data
src/utils.ts          regex, E.164 / BCP 47 / flag helpers. loads NO data
src/internal/         lazy(), groupBy(), rank() / normalize(). not exported
src/index.ts          re-exports everything
test/                 node:test via `bun test`
```

Every `src/<module>.ts` (except `internal/` and `codes.ts`) is a separate build entry (`tsdown.config.ts`) and a package subpath export (`package.json` `exports` + `typesVersions` for node10 resolution).

## Data model

All records are arrays of plain objects, sorted by code. `code` is always the primary key.

- **Country**: `code` (alpha-2), `alpha3`, `numeric` (string, zero-padded), `name`, `nativeName?`, `flag`, `capital?`, `continent`, `currencies[]` (ISO 4217), `phones[]` (calling codes, digits), `phoneLengths[]` (valid national lengths, ascending), `languages[]` (official / de facto official, most spoken first), `otherLanguages[]`.
- **Currency**: `code`, `numeric`, `name`, `symbol`, `narrowSymbol?`, `digits` (minor units), `type` (`fiat | fund | metal | special`), `main?` (issuing country, like `Phone.main`). Country relations only reference `fiat`. `main` follows the ISO convention that a code starts with its country's alpha-2 (`INR` -> `IN`); the multinational ones are picked by hand, by central-bank seat: `EUR` DE (ECB, Frankfurt), `XOF` SN (BCEAO, Dakar), `XAF` CM (BEAC, Yaoundé), `XCD` KN (ECCB, Basseterre), `XCG` CW, `XPF` PF (closest call: NC has about the same population). Metals, special codes and `XAD` have no `main`. `getCurrencyCountries` returns `main` first, then A-Z.
- **Language**: `code` (BCP 47 language or language-script tag, e.g. `hi`, `zh-Hant`), `name`, `nativeName?`, `direction`.
- **Phone**: `code` (digits), `dial` (`+91`), `name`, `main` (country that owns the code; shared codes like `+1` list every country via `Country.phones`).
- **Tld**: `code` (DNS form: lowercase ASCII, no dot, punycode for IDNs, e.g. `in`, `xn--h2brj9c`), `domain` (display form with the dot, `.भारत`), `country`, `idn`. A TLD has exactly one country, so the link is stored **on the TLD** and `Country.tlds` is not a field: `getCountryTlds` groups at runtime (ASCII first). That is the one place the "relations live on the country" rule is inverted, because the relation is many-to-one the other way round.

Decisions worth knowing:

- **249 countries = official ISO 3166-1.** Kosovo (`XK`, user-assigned) is excluded. Add it if a use case needs it, but it has no ISO numeric/alpha-3.
- **Languages are BCP 47 language tags, not locales.** `getLanguage("en-US")` falls back to `en`.
- **Locales (`ml-IN`) are derived, not stored.** A locale is every `Country.languages` + `Country.otherLanguages` entry joined with the country code (1,037 today), built at runtime in `src/locales.ts`. Only the `LocaleCode` union is generated (`scripts/codegen.ts`, same formula; a test checks they agree). `primary` = the language is in `Country.languages`. `getLocale` resolves shorthands (`zh-TW` -> `zh-Hant-TW`) but returns `undefined` for valid-but-unlisted pairs such as `fr-IN`, and for non-country regions (`es-419`, `en-001`). To list a pair, fix the country's language lists in `data/countries.json`. Country `languages` = official + de facto official (CLDR `_officialStatus`); `otherLanguages` = regionally official or >= 1% of population.
- **Currency list excludes withdrawn codes** (`ANG`, `BGN`, `CUC`, ...). Country currencies are legal tender as of the initial extraction (2026-12-22): Bulgaria is `EUR` since 2026-01-01, Curaçao/Sint Maarten `XCG`.
- **TLDs are ccTLDs only**, active in the IANA root zone and mapped to an ISO 3166-1 country. ASCII code = lowercase alpha-2, except `.uk` (`GB`). Left out on purpose: `.gb` (reserved, never delegated), `.ac` / `.eu` / `.su` and the IDNs `.ею` / `.ευ` (not ISO countries), and generic TLDs. BL, BQ, EH, MF and UM have no delegated TLD. Each IDN was mapped to its country by hand from the IANA registry's sponsoring organisation; `data:check` flags a new one.
- **Phone lengths** are per country, not per calling code (`+44`: GB `[9, 10]`, GG `[10]`), so `Country.phoneLengths` holds them. They are the union of libphonenumber's `fixedLine` and `mobile` `possibleLengths` (national number, no trunk prefix). Toll-free / premium / shared-cost are left out on purpose: they are what makes India look like 8-13 digits instead of 10. `[]` for AQ, BV, GS, HM, PN, TF, UM. `isPossiblePhone` (in `relations.ts`) only checks length. `data:check` compares against the same XML.
- **Phone codes are prefix-free** (E.164 guarantees it), so `parsePhone` is unambiguous. NANP area codes are _not_ modelled: `+1` resolves to `US` with every NANP country in `candidates`.
- `nativeName` is missing for languages CLDR has no locale data for. That is intentional, do not invent values.

## Commands

```bash
bun install
bun run check          # tsc --noEmit (includes test/types.test.ts compile-time tests)
bun run test           # bun test
bun run lint           # biome check .
bun run build          # tsdown -> dist/
bun run generate       # data/*.json -> src/codes.ts
bun run data:check     # compare data/ with the latest upstream sources (exit 1 = drift)
```

`prepublishOnly` runs check + test + build.

## Changing data

1. Edit `data/*.json` by hand. Keep arrays sorted by `code`.
2. `bun run generate` (updates `src/codes.ts`; `test/data.test.ts` fails if you forget).
3. `bun run check && bun run test`.

`data.test.ts` enforces: uniqueness, sort order, code formats, every cross-reference resolves, flags derive from codes, phone codes are prefix-free, `dial === "+" + code`.

## Keeping data fresh

`bun run data:check` fetches the latest upstream data and prints what differs from `data/`. It never writes. Run it before a release and whenever ISO / CLDR announce a change, then fix `data/*.json` by hand and `bun run generate`.

| Dataset      | Compared against                                                                             |
| ------------ | -------------------------------------------------------------------------------------------- |
| `countries`  | Wikidata SPARQL: ISO 3166-1 alpha-2 / alpha-3 / numeric (there is no free official ISO feed) |
| `currencies` | SIX Group list-one.xml (the ISO 4217 maintenance agency): codes, numeric, minor units        |
| `languages`  | IANA Language Subtag Registry: every code must exist and not be deprecated                   |
| `phones`     | libphonenumber `PhoneNumberMetadata.xml`: calling codes, main country, national lengths      |
| `cldr`       | Unicode CLDR JSON: country currencies (tender dates) and country languages                   |
| `tlds`       | IANA Root Zone Database: active country-code TLDs, new / removed / non-ISO ones              |

Exit code 0 = in sync, 1 = drift, 2 = a source could not be fetched. `--only=currencies,cldr` limits the run. Names, symbols and native names are not checked; those come from CLDR / `Intl` and are reviewed by hand.

## Releasing

`.github/workflows/stage.yml` runs on a push to `main` that changes `package.json` (bump `version`), or manually. It lints, type-checks, tests, builds, then runs `npm stage publish`, which uploads the tarball **without** publishing it. A maintainer approves it on npmjs.com (or `npm stage approve <id>`), which is where 2FA happens. It skips versions already on npm. Auth is npm trusted publishing (OIDC, `id-token: write`): link this repo and workflow to the package in npm settings once.

## Adding a new code type (the pattern)

e.g. timezones, ISO 3166-2 subdivisions, airport codes, MCC/MNC.

1. `data/<name>.json`: array of records sorted by `code`. If it relates to countries, store the relation **on the country** (new field), not on the new record.
2. `scripts/codegen.ts`: add `<Name>Code` union. Run `bun run generate`.
3. `src/type.ts`: add the interface.
4. `src/<name>.ts`: copy `src/currencies.ts` as the template: list, `<name>Codes`, lazy index, `get<Name>` overloads, `search<Name>s`, `is<Name>Code`.
5. `src/relations.ts`: add `getCountry<Name>s` and `get<Name>Countries`. `src/search.ts`: add a bucket.
6. `src/index.ts` re-export; `tsdown.config.ts` entry; `package.json` `exports` + `typesVersions`.
7. Tests: data integrity, module, relations, plus a case in `test/treeshake.test.ts`.
8. README section (short, code first).

## Data sources

The JSON was generated once from the open-source datasets below (installed in a throwaway directory, then removed) and is now maintained by hand. They are credited here, not depended on.

| Source                                   | License     | Used for                                                 |
| ---------------------------------------- | ----------- | -------------------------------------------------------- |
| `i18n-iso-countries`                     | MIT         | alpha-2 / alpha-3 / numeric                              |
| `countries-list`                         | MIT         | native name, capital, continent, short names             |
| `currency-codes`                         | MIT         | ISO 4217 numeric + minor units                           |
| `libphonenumber-js`                      | MIT         | E.164 calling codes                                      |
| libphonenumber `PhoneNumberMetadata.xml` | Apache-2.0  | national number lengths (facts only)                     |
| `cldr-core` (Unicode CLDR)               | Unicode-3.0 | country languages, currency tender dates                 |
| Node `Intl` (ICU/CLDR)                   | Unicode-3.0 | English / native names, currency symbols, text direction |
| `iso-639-1`, `iso-639-3`                 | MIT         | fallback language names                                  |
| IANA Root Zone Database                  | Public data | ccTLD list (`iana.org/domains/root/db`, scraped once)    |

How it was derived, in case you need to redo or audit it:

- Countries: ISO list from `i18n-iso-countries` minus `XK`; short names from `countries-list` with diacritics restored for AX, BL, BQ, CI, CW, RE, ST, TL; flags computed from the code.
- Currencies: `currency-codes` plus `XCG`, minus `ANG`, `BGN`, `CUC`. Country currencies: CLDR `currencyData` entries that are tender on the extraction date, fiat only. Symbols from `Intl.NumberFormat`.
- Languages: CLDR `territoryInfo`. Primary = `official` / `de_facto_official` (else the top language if >= 50%); other = `official_regional` or >= 1% of population; `und` dropped. Names from `Intl.DisplayNames`, falling back to ISO 639-1/3.
- TLDs: IANA root zone DB rows with type "Country Code", status "Active", sponsor not "Reserved". ASCII ones map by alpha-2; IDNs by hand. `domain` is `url.domainToUnicode(code)`; a test checks both directions.
- Phone lengths: libphonenumber `PhoneNumberMetadata.xml` (Apache-2.0, facts only), union of `fixedLine` + `mobile` `possibleLengths` per territory.
- Phones: `libphonenumber-js` calling codes; `+1` and `+7` get zone names; Antarctica (`+672`) added from `countries-list`.

Evaluated and **not used**: `world-countries` (mledoze/countries) is ODbL, whose share-alike terms would infect this package's data. Do not copy from it.
Also considered: `country-data`, `country-codes-list`.

Keep every source permissively licensed (MIT / Unicode / CC0 / public domain).

## Ideas (not started)

- Localized names: `getCountryName("IN", "hi")`. Ship as separate per-locale JSON so it stays opt-in and tree-shakable (`Intl.DisplayNames` is the zero-data alternative).
- ISO 3166-2 subdivisions, timezones (IANA), MCC/MNC, airports (IATA/ICAO), postal code formats + regex per country.
- Phone: NANP area codes -> country, national number length / formatting per country, `toE164(country, local)`.
- Kosovo (`XK`) as an opt-in extra.
- Currency <-> locale-aware formatting helpers.
- JSON Schema files for `data/*.json`.
- Scheduled CI: run `bun run data:check` monthly and open an issue when it exits 1.
- Extend `data:check` to cover names / symbols / native names (CLDR JSON `main/en`).

## Known loose ends

- `package.json` `repository` / `bugs` / `homepage` still point at the template repo. No `license` field or LICENSE file yet (all sources are permissive, MIT is the natural fit).
