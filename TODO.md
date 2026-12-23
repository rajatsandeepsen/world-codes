# TODO

Roadmap for `world-codes`. Read [AGENTS.md](./AGENTS.md) first, especially the golden rules and "Adding a new code type".

Rules every new code type must follow:

- Country alpha-2 stays the root. Store the relation **on the country**, derive the reverse at runtime.
- One `data/<name>.json`, one `src/<name>.ts`, one build entry. A module imports only its own data.
- Permissive license only (MIT / Unicode / CC0 / public domain / Apache-2.0). Check the license **before** extracting. Never copy ODbL or CC BY-SA data.
- Big datasets (airports, subdivisions) ship as separate subpaths so they never land in a bundle that did not ask for them.

## Next up: housekeeping

- [ ] Add a `license` field and a `LICENSE` file (MIT fits every current data source).
- [ ] Fix `repository`, `bugs` and `homepage` in `package.json` (still the template's).
- [ ] Make `build` and `prepublishOnly` run `bun run generate` first, so `src/codes.ts` can never be stale.
- [ ] Scheduled CI: run `bun run data:check` monthly and open an issue when it exits 1.
- [ ] Publish JSON Schema files for `data/*.json`.
- [ ] Extend `data:check` to cover names, symbols and native names (CLDR JSON `main/en`).

## Tier 1: country-rooted, small, easy

Each is one JSON file and one field on the country (or a lookup by country). Best value for the effort.

- [ ] **Time zones (IANA).** `Country.timezones[]`, `getTimezone("Asia/Kolkata")`, `getCountryTimezones`, `getTimezoneCountries`. Source: IANA `zone1970.tab` / `iso3166.tab` (public domain), offsets via `Intl`.
- [x] **Internet TLDs (ccTLD).** Done: `data/tlds.json`, `getTld`, `parseTld`, `getCountryTlds`, `getTldCountry`, `findCountryByDomain`, `data:check` coverage. Follow-up: `.gb` is reserved and `.ac` / `.su` are not ISO, so they are left out.
- [ ] **Postal code formats.** Per-country regex + example, `isPostalCode("IN", "560001")`. Source: Google libaddressinput data (Apache-2.0) or CLDR `postalCodeData`. Verify the license before extracting.
- [ ] **Regional settings (CLDR `supplemental`).** First day of week, measurement system (metric / US / UK), paper size, default calendar, week-end days. Per country, tiny.
- [ ] **UN M49 regions + sub-regions.** `Country.region` / `subregion` ("Southern Asia"), numeric M49 codes. Source: CLDR `territoryContainment`. Today we only have `continent`.
- [ ] **Scripts (ISO 15924).** `Latn`, `Deva`, ... with name, numeric code and direction. Source: IANA registry (already used by `data:check`). Lets `Language` link to its script(s).
- [ ] **ISO 639-3 / 639-2 for languages.** `Language.alpha3`, so `eng` <-> `en`. Source: SIL ISO 639-3 tables (check terms) or CLDR `languageAlias`.

- [x] **Regioned language tags (locales).** Done: `ml-IN`, `en-IN`, `zh-Hant-TW`, derived from country languages (`getLocale`, `getCountryLocales`, `getLanguageLocales`, `searchLocales`). Follow-up: `Intl` per-locale date / number formats, and `en-001` / `es-419` (UN M49 regions) if region support lands.

## Tier 2: country-rooted, medium

- [ ] **IBAN formats.** Per-country length, structure and regex, `isIban(value)` with mod-97 check. Source: SWIFT IBAN registry (facts; confirm we can re-publish).
- [ ] **VAT / tax ID formats.** Per-country regex for EU VAT and a few big ones (IN GSTIN, GB, US EIN, AU ABN, BR CNPJ).
- [ ] **ISO 3166-2 subdivisions.** States and provinces (`IN-KA`), `getSubdivisions("IN")`, `getSubdivision("IN-KA")`. Source: Wikidata (CC0) and CLDR subdivision names. Roughly 5,000 records, so a separate subpath and its own JSON.
- [ ] **Stock exchanges (ISO 10383 MIC).** `XNAS`, `XNSE`, ... with country, city, name. Source: ISO 10383 free MIC list.
- [ ] **Vehicle registration, IOC and FIFA codes.** Short alternate country codes, stored as extra fields on `Country`.
- [ ] **Calling code extras.** NANP area codes -> country, national number formatting, `toE164(country, local)`. (Lengths are done: `Country.phoneLengths`, `isPossiblePhone`.).
- [ ] **Driving side, plug types, voltage.** Useful for travel and e-commerce apps. Needs a clean permissive source first; Wikipedia is CC BY-SA, so do not copy from it.

## Tier 3: large datasets (opt-in subpaths, never in the root bundle)

- [ ] **Airports (IATA / ICAO).** Source: OurAirports (public domain). About 70,000 rows, so filter to airports with IATA codes and keep it behind `world-codes/airports`.
- [ ] **Cities / localities (GeoNames IDs).** CC BY 4.0 needs attribution. Decide whether that is acceptable before starting.
- [ ] **MCC / MNC (mobile networks).** The ITU list is the authority; most open copies are scraped from Wikipedia (CC BY-SA). Find a clean source or skip.
- [ ] **Localized names.** `getCountryName("IN", "hi")`, shipped as per-locale JSON so it stays opt-in. `Intl.DisplayNames` is the zero-data alternative.

## Tier 4: not country-rooted (decide if they belong here)

These break the "country is the root" idea. Only add them if the project's scope grows from "country codes" to "codes of all kinds", and keep them in their own subpaths.

- [ ] HTTP status codes.
- [ ] MIME types.
- [ ] Unicode scripts and blocks.
- [ ] Locale-aware currency formatting helpers.

## Out of scope for now

- Kosovo (`XK`). User-assigned, not ISO. Could ship as an opt-in extra if a real use case appears.
- Cryptocurrency tickers. Not an ISO standard and they change constantly.
- Real-time data (exchange rates, current time). The package is static data only.
