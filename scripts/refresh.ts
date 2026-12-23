/**
 * Compare data/*.json with the latest upstream sources. Read-only: it never edits data/.
 * No dependencies, just `fetch`.
 *
 *   bun run data:check                    # every source
 *   bun run data:check -- --only=currencies,cldr
 *
 * Exit code: 0 = in sync, 1 = differences found, 2 = a source could not be fetched.
 * Apply changes by hand to data/*.json, then `bun run generate`.
 *
 * Sources:
 *   countries   Wikidata SPARQL (ISO 3166-1 alpha-2 / alpha-3 / numeric, CC0)
 *   currencies  SIX Group, the ISO 4217 maintenance agency
 *   languages   IANA Language Subtag Registry (BCP 47)
 *   phones      Google libphonenumber PhoneNumberMetadata.xml
 *   cldr        Unicode CLDR: country currencies (tender dates) and country languages
 *   tlds        IANA Root Zone Database: country-code TLDs
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const load = <T>(name: string): T[] =>
	JSON.parse(readFileSync(join(ROOT, "data", `${name}.json`), "utf8"));

interface Country {
	code: string;
	alpha3: string;
	numeric: string;
	currencies: string[];
	phones: string[];
	phoneLengths: number[];
	languages: string[];
	otherLanguages: string[];
}
interface Currency {
	code: string;
	numeric: string;
	digits: number;
	type: string;
}
interface Language {
	code: string;
}
interface Phone {
	code: string;
	main: string;
}
interface Tld {
	code: string;
	country: string;
}

const countries = load<Country>("countries");
const currencies = load<Currency>("currencies");
const languages = load<Language>("languages");
const phones = load<Phone>("phones");
const tlds = load<Tld>("tlds");

const UA = "world-codes-refresh-script";
const get = async (url: string, headers: Record<string, string> = {}) => {
	const res = await fetch(url, { headers: { "User-Agent": UA, ...headers } });
	if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
	return res;
};
const text = async (url: string) => (await get(url)).text();
const json = async <T>(url: string) => (await get(url)).json() as Promise<T>;

type Check = () => Promise<string[]>;
const diffSets = (
	label: string,
	ours: Iterable<string>,
	theirs: Iterable<string>,
) => {
	const o = new Set(ours);
	const t = new Set(theirs);
	const out: string[] = [];
	const onlyTheirs = [...t].filter((x) => !o.has(x)).sort();
	const onlyOurs = [...o].filter((x) => !t.has(x)).sort();
	if (onlyTheirs.length)
		out.push(`${label}: upstream has, we don't: ${onlyTheirs.join(" ")}`);
	if (onlyOurs.length)
		out.push(`${label}: we have, upstream doesn't: ${onlyOurs.join(" ")}`);
	return out;
};

// ---------------------------------------------------------------- currencies

const checkCurrencies: Check = async () => {
	const xml = await text(
		"https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml",
	);
	const upstream = new Map<string, { numeric: string; digits: number }>();
	for (const entry of xml.split("<CcyNtry>").slice(1)) {
		const tag = (name: string) =>
			entry.match(new RegExp(`<${name}[^>]*>([^<]*)</${name}>`))?.[1];
		const code = tag("Ccy");
		if (!code || upstream.has(code)) continue;
		const units = tag("CcyMnrUnts");
		upstream.set(code, {
			numeric: tag("CcyNbr") as string,
			digits: units && /^\d+$/.test(units) ? Number(units) : 0,
		});
	}
	const out = diffSets(
		"currencies",
		currencies.map((c) => c.code),
		upstream.keys(),
	);
	for (const c of currencies) {
		const u = upstream.get(c.code);
		if (!u) continue;
		if (u.numeric !== c.numeric)
			out.push(`${c.code}: numeric ${c.numeric} -> ${u.numeric}`);
		if (u.digits !== c.digits)
			out.push(`${c.code}: digits ${c.digits} -> ${u.digits}`);
	}
	return out;
};

// ----------------------------------------------------------------- languages

const checkLanguages: Check = async () => {
	const registry = await text(
		"https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry",
	);
	const subtags = new Map<
		string,
		{ deprecated: boolean; preferred?: string }
	>();
	for (const record of registry.split("%%").slice(1)) {
		const field = (name: string) =>
			record.match(new RegExp(`^${name}: (.+)$`, "m"))?.[1];
		const type = field("Type");
		const subtag = field("Subtag");
		if ((type === "language" || type === "script") && subtag) {
			subtags.set(`${type}:${subtag.toLowerCase()}`, {
				deprecated: Boolean(field("Deprecated")),
				preferred: field("Preferred-Value"),
			});
		}
	}
	const out: string[] = [];
	for (const { code } of languages) {
		const [language, script] = code.split("-");
		const checks: [string, string][] = [["language", language]];
		if (script) checks.push(["script", script]);
		for (const [type, subtag] of checks) {
			const found = subtags.get(`${type}:${subtag.toLowerCase()}`);
			if (!found)
				out.push(
					`${code}: ${type} subtag "${subtag}" is not in the IANA registry`,
				);
			else if (found.deprecated) {
				out.push(
					`${code}: ${type} subtag "${subtag}" is deprecated${found.preferred ? `, use "${found.preferred}"` : ""}`,
				);
			}
		}
	}
	return out;
};

// -------------------------------------------------------------------- phones

/** "7,[9-11]" -> [7, 9, 10, 11] */
const expandLengths = (spec: string): number[] =>
	spec
		.replace(/[[\]]/g, "")
		.split(",")
		.flatMap((part) => {
			const range = part.match(/^(\d+)-(\d+)$/);
			if (!range) return /^\d+$/.test(part) ? [Number(part)] : [];
			return Array.from(
				{ length: Number(range[2]) - Number(range[1]) + 1 },
				(_, i) => Number(range[1]) + i,
			);
		});

/** Fixed-line + mobile national lengths of one <territory> body, ascending. */
const subscriberLengths = (body: string): number[] => {
	const found = new Set<number>();
	for (const type of ["fixedLine", "mobile"]) {
		const block = body.match(
			new RegExp(`<${type}>([\\s\\S]*?)</${type}>`),
		)?.[1];
		const spec = block?.match(
			/<possibleLengths[^>]*\bnational="([^"]*)"/,
		)?.[1];
		if (spec) for (const n of expandLengths(spec)) found.add(n);
	}
	return [...found].sort((a, b) => a - b);
};

const checkPhones: Check = async () => {
	const xml = await text(
		"https://raw.githubusercontent.com/google/libphonenumber/master/resources/PhoneNumberMetadata.xml",
	);
	const byId = new Map<string, string>();
	const lengthsOf = new Map<string, number[]>();
	const mainOf = new Map<string, string>();
	const idsOf = new Map<string, string[]>();
	for (const [, attrs, body] of xml.matchAll(
		/<territory\s+([^>]*)>([\s\S]*?)<\/territory>/g,
	)) {
		const id = attrs.match(/\bid="([A-Z]{2})"/)?.[1];
		const code = attrs.match(/\bcountryCode="(\d+)"/)?.[1];
		if (!id || !code) continue;
		byId.set(id, code);
		lengthsOf.set(id, subscriberLengths(body));
		idsOf.set(code, [...(idsOf.get(code) ?? []), id]);
		if (/mainCountryForCode="true"/.test(attrs)) mainOf.set(code, id);
	}
	const isoIds = new Set(countries.map((c) => c.code));
	const out: string[] = [];
	for (const c of countries) {
		const upstream = byId.get(c.code);
		if (!upstream) continue; // e.g. AQ is not in libphonenumber
		if (!c.phones.includes(upstream)) {
			out.push(
				`${c.code}: calling code ${c.phones.join(",")} -> ${upstream}`,
			);
		}
		const lengths = lengthsOf.get(c.code) ?? [];
		if (lengths.join() !== c.phoneLengths.join()) {
			out.push(
				`${c.code}: phone lengths [${c.phoneLengths}] -> [${lengths}]`,
			);
		}
	}
	// ISO-only: ignore ids that are not ISO 3166-1 countries (AC, XK, 001).
	const upstreamCodes = [...idsOf]
		.filter(([, ids]) => ids.some((id) => isoIds.has(id)))
		.map(([code]) => code);
	out.push(
		...diffSets(
			"phone codes",
			phones.map((p) => p.code),
			upstreamCodes,
		),
	);
	for (const p of phones) {
		const main = mainOf.get(p.code) ?? idsOf.get(p.code)?.[0];
		if (main && isoIds.has(main) && main !== p.main) {
			out.push(`+${p.code}: main country ${p.main} -> ${main}`);
		}
	}
	return out;
};

// ------------------------------------------------------------------ countries

const checkCountries: Check = async () => {
	const query =
		"SELECT ?a2 ?a3 ?num WHERE { ?c wdt:P297 ?a2 . OPTIONAL { ?c wdt:P298 ?a3 } OPTIONAL { ?c wdt:P299 ?num } }";
	const data = await json<{
		results: {
			bindings: {
				a2: { value: string };
				a3?: { value: string };
				num?: { value: string };
			}[];
		};
	}>(
		`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,
	);
	const upstream = new Map<string, { a3: Set<string>; num: Set<string> }>();
	for (const b of data.results.bindings) {
		const entry = upstream.get(b.a2.value) ?? {
			a3: new Set(),
			num: new Set(),
		};
		if (b.a3) entry.a3.add(b.a3.value);
		if (b.num) entry.num.add(b.num.value);
		upstream.set(b.a2.value, entry);
	}
	const out: string[] = [];
	for (const c of countries) {
		const u = upstream.get(c.code);
		if (!u)
			out.push(
				`${c.code}: not in Wikidata ISO 3166-1 (retired or removed?)`,
			);
		else {
			if (!u.a3.has(c.alpha3))
				out.push(
					`${c.code}: alpha-3 ${c.alpha3} not in ${[...u.a3].join(",")}`,
				);
			if (!u.num.has(c.numeric))
				out.push(
					`${c.code}: numeric ${c.numeric} not in ${[...u.num].join(",")}`,
				);
		}
	}
	// Wikidata also lists exceptional / user-assigned / withdrawn codes (XK, AC, SU, ...).
	// Only flag a code when it carries both an alpha-3 and a numeric code, i.e. looks like a real new country.
	const ours = new Set(countries.map((c) => c.code));
	for (const [code, u] of upstream) {
		if (
			!ours.has(code) &&
			u.a3.size &&
			u.num.size &&
			!/^(AN|CS|DD|SU|YU|ZR|TP|FX|BU|CT|HV|JT|MI|NH|NQ|PC|PU|PZ|RH|VD|WK|YD|CYP)$/.test(
				code,
			)
		) {
			out.push(
				`${code}: in Wikidata with alpha-3 + numeric, not in our list (new country, or a withdrawn code to ignore)`,
			);
		}
	}
	return out;
};

// ---------------------------------------------------------------------- CLDR

type Pop = { _populationPercent?: string; _officialStatus?: string };

const checkCldr: Check = async () => {
	const base =
		"https://raw.githubusercontent.com/unicode-org/cldr-json/main/cldr-json/cldr-core";
	const [pkg, territory, currency] = await Promise.all([
		json<{ version: string }>(`${base}/package.json`),
		json<{
			supplemental: {
				territoryInfo: Record<
					string,
					{ languagePopulation?: Record<string, Pop> }
				>;
			};
		}>(`${base}/supplemental/territoryInfo.json`),
		json<{
			supplemental: {
				currencyData: {
					region: Record<
						string,
						Record<
							string,
							{ _from?: string; _to?: string; _tender?: string }
						>[]
					>;
				};
			};
		}>(`${base}/supplemental/currencyData.json`),
	]);
	const out: string[] = [`(CLDR ${pkg.version})`];
	const today = new Date().toISOString().slice(0, 10);
	const fiat = new Set(
		currencies.filter((c) => c.type === "fiat").map((c) => c.code),
	);
	const knownCurrency = new Set(currencies.map((c) => c.code));
	const knownLanguage = new Set(languages.map((l) => l.code));
	const same = (a: string[], b: string[]) =>
		a.length === b.length && a.every((x) => b.includes(x));

	for (const c of countries) {
		// currencies: legal tender today
		const active = (
			currency.supplemental.currencyData.region[c.code] ?? []
		).flatMap((entry) =>
			Object.entries(entry)
				.filter(
					([, v]) =>
						v._tender !== "false" &&
						(!v._from || v._from <= today) &&
						(!v._to || v._to > today),
				)
				.map(([code]) => code),
		);
		for (const code of active) {
			if (!knownCurrency.has(code))
				out.push(
					`${c.code}: uses ${code}, which is not in currencies.json`,
				);
		}
		const wanted = active.filter((code) => fiat.has(code));
		if (!same(c.currencies, wanted))
			out.push(
				`${c.code}: currencies ${c.currencies.join(",")} -> ${wanted.join(",")}`,
			);

		// languages
		const entries = Object.entries(
			territory.supplemental.territoryInfo[c.code]?.languagePopulation ??
				{},
		)
			.filter(([lang]) => lang !== "und")
			.map(([lang, v]) => ({
				lang: lang.replace(/_/g, "-"),
				pct: Number(v._populationPercent ?? 0),
				status: v._officialStatus,
			}))
			.sort((a, b) => b.pct - a.pct);
		const primary = entries.filter(
			(e) => e.status === "official" || e.status === "de_facto_official",
		);
		if (!primary.length && entries[0] && entries[0].pct >= 50)
			primary.push(entries[0]);
		const other = entries.filter(
			(e) =>
				!primary.includes(e) &&
				(e.status === "official_regional" || e.pct >= 1),
		);
		const known = (list: { lang: string }[]) =>
			list.map((e) => e.lang).filter((l) => knownLanguage.has(l));
		if (!same(c.languages, known(primary)))
			out.push(
				`${c.code}: languages ${c.languages.join(",")} -> ${known(primary).join(",")}`,
			);
		if (!same(c.otherLanguages, known(other)))
			out.push(
				`${c.code}: otherLanguages differ (+${known(other)
					.filter((l) => !c.otherLanguages.includes(l))
					.join(
						",",
					)} -${c.otherLanguages.filter((l) => !known(other).includes(l)).join(",")})`,
			);
	}
	return out.length === 1 ? [] : out;
};

// --------------------------------------------------------------------- tlds

// Country-code TLDs that are not ISO 3166-1 countries: .ac (Ascension), .eu / .ею / .ευ (EU), .su (USSR).
const NOT_A_COUNTRY = new Set(["ac", "eu", "su", "xn--e1a4c", "xn--qxa6a"]);

const checkTlds: Check = async () => {
	const html = await text("https://www.iana.org/domains/root/db");
	const upstream = new Map<string, string>();
	for (const [row] of html.matchAll(/<tr>.*?<\/tr>/gs)) {
		const cells = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map((c) =>
			c[1]
				.replace(/<[^>]*>/g, " ")
				.replace(/\s+/g, " ")
				.trim(),
		);
		const code = row.match(/db\/([^"]+)"/)?.[1];
		if (!code || cells[2] !== "Country Code" || cells[1] !== "Active")
			continue;
		if (/^Reserved/.test(cells[3])) continue; // .gb
		upstream.set(code, cells[3]);
	}
	if (upstream.size < 250) throw new Error("IANA page layout changed");

	const out: string[] = [];
	const ours = new Set(tlds.map((t) => t.code));
	for (const code of upstream.keys()) {
		if (!ours.has(code) && !NOT_A_COUNTRY.has(code))
			out.push(
				code.startsWith("xn--")
					? `.${code}: new IDN ccTLD, add it with its country`
					: `.${code}: new ccTLD upstream, we don't have it`,
			);
	}
	for (const t of tlds) {
		if (!upstream.has(t.code))
			out.push(
				`.${t.code}: in data/tlds.json but not an active ccTLD upstream`,
			);
	}
	// ASCII ccTLDs are the country's alpha-2 (except .uk).
	const iso = new Set(countries.map((c) => c.code));
	for (const code of upstream.keys()) {
		if (code.length !== 2 || NOT_A_COUNTRY.has(code)) continue;
		const country = code === "uk" ? "GB" : code.toUpperCase();
		if (!iso.has(country))
			out.push(
				`.${code}: not an ISO 3166-1 country, add to NOT_A_COUNTRY?`,
			);
	}
	return out;
};

// ---------------------------------------------------------------------- main

const checks: Record<string, Check> = {
	countries: checkCountries,
	currencies: checkCurrencies,
	languages: checkLanguages,
	phones: checkPhones,
	cldr: checkCldr,
	tlds: checkTlds,
};

const only = process.argv
	.find((a) => a.startsWith("--only="))
	?.slice(7)
	.split(",");
const selected = Object.keys(checks).filter(
	(name) => !only || only.includes(name),
);
if (only?.some((name) => !(name in checks))) {
	console.error(
		`unknown source in --only. choose from: ${Object.keys(checks).join(", ")}`,
	);
	process.exit(2);
}

let differences = 0;
let failed = 0;
for (const name of selected) {
	try {
		const lines = await checks[name]();
		if (lines.length === 0) console.log(`ok       ${name}`);
		else {
			differences += lines.length;
			console.log(`DIFF     ${name} (${lines.length})`);
			for (const line of lines) console.log(`           ${line}`);
		}
	} catch (error) {
		failed++;
		console.log(`FAILED   ${name}: ${(error as Error).message}`);
	}
}
process.exit(failed ? 2 : differences ? 1 : 0);
