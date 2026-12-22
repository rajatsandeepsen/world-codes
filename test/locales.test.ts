import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import countries from "../data/countries.json";
import {
	getCountryLocales,
	getLanguageLocales,
	getLocale,
	isLocaleCode,
	localeCodes,
	locales,
	searchLocales,
} from "../src/locales";

const codes = (list: { code: string }[]) => list.map((x) => x.code);

describe("locales", () => {
	it("is every language a country lists, joined with the country", () => {
		const expected = countries.flatMap((c) =>
			[...c.languages, ...c.otherLanguages].map((l) => `${l}-${c.code}`),
		);
		assert.equal(locales.length, expected.length);
		assert.deepEqual([...localeCodes], expected.sort());
		assert.equal(new Set(localeCodes).size, localeCodes.length);
	});

	it("getLocale resolves ml-IN and en-IN", () => {
		const ml = getLocale("ml-IN");
		assert.equal(ml.code, "ml-IN");
		assert.equal(ml.name, "Malayalam (India)");
		assert.equal(ml.language.nativeName, "മലയാളം");
		assert.equal(ml.country.name, "India");
		assert.equal(ml.primary, false, "Malayalam is regional, not national");

		const en = getLocale("en-IN");
		assert.equal(en.name, "English (India)");
		assert.equal(en.primary, true);
		assert.equal(getLocale("hi-IN").primary, true);
	});

	it("accepts the ways people write a locale", () => {
		const ml = getLocale("ml-IN");
		for (const form of ["ml-in", "ML-IN", "ml_IN", " ml-IN "])
			assert.equal(getLocale(form), ml, form);
		assert.equal(
			getLocale("zh-TW")?.code,
			"zh-Hant-TW",
			"country's script",
		);
		assert.equal(getLocale("zh-Hant-TW")?.code, "zh-Hant-TW");
		assert.equal(getLocale("zh-Hans-CN")?.code, "zh-CN");
		assert.equal(getLocale("sr-Latn-RS")?.code, "sr-Latn-RS");
		assert.equal(getLocale("sr-RS")?.code, "sr-RS");
	});

	it("only lists languages a country really uses", () => {
		assert.equal(
			getLocale("fr-IN"),
			undefined,
			"valid tag, not used in India",
		);
		assert.equal(getLocale("xx-IN"), undefined);
		assert.equal(getLocale("en-ZZ"), undefined);
		assert.equal(getLocale("en-IND"), undefined, "alpha-2 regions only");
		assert.equal(
			getLocale("es-419"),
			undefined,
			"UN M49 regions are not countries",
		);
		assert.equal(getLocale("en"), undefined, "no region");
		assert.equal(getLocale(""), undefined);
		assert.equal(getLocale(null), undefined);
	});

	it("guard", () => {
		assert.ok(isLocaleCode("ml-IN"));
		assert.ok(!isLocaleCode("ml-in"));
		assert.ok(!isLocaleCode("ml"));
		assert.ok(!isLocaleCode(null));
	});

	it("getCountryLocales: official languages first", () => {
		const india = getCountryLocales("IN");
		assert.deepEqual(codes(india).slice(0, 2), ["hi-IN", "en-IN"]);
		assert.ok(codes(india).includes("ml-IN"));
		assert.ok(india.slice(0, 2).every((l) => l.primary));
		assert.ok(india.slice(2).every((l) => !l.primary));
		assert.deepEqual(
			codes(getCountryLocales("IND")),
			codes(india),
			"any format",
		);
		assert.deepEqual(getCountryLocales("ZZ"), []);
	});

	it("getLanguageLocales", () => {
		const en = codes(getLanguageLocales("en"));
		for (const c of ["en-US", "en-GB", "en-IN", "en-AU"])
			assert.ok(en.includes(c), c);
		const primary = codes(getLanguageLocales("en", { primary: true }));
		assert.ok(primary.includes("en-IN") && !primary.includes("en-SE"));
		assert.deepEqual(
			en.slice(0, primary.length),
			primary,
			"official first",
		);
		assert.deepEqual(
			codes(getLanguageLocales("en-US")),
			en,
			"locale -> language",
		);
		assert.deepEqual(
			codes(getLanguageLocales("zh-Hant", { primary: true })),
			["zh-Hant-HK", "zh-Hant-MO", "zh-Hant-TW"],
		);
		assert.deepEqual(getLanguageLocales("xx"), []);
	});

	it("searchLocales", () => {
		assert.equal(searchLocales("ml-IN")[0].code, "ml-IN");
		assert.equal(searchLocales("ml_in")[0].code, "ml-IN");
		assert.equal(searchLocales("Malayalam (India)")[0].code, "ml-IN");
		assert.ok(searchLocales("malayalam").some((l) => l.code === "ml-IN"));
		assert.equal(searchLocales("മലയാളം")[0].language.code, "ml");
		assert.equal(searchLocales("english", { limit: 3 }).length, 3);
		assert.deepEqual(searchLocales(""), []);
	});

	it("every tag is understood by Intl", () => {
		for (const l of locales) {
			assert.equal(Intl.getCanonicalLocales(l.code).length, 1, l.code);
		}
	});
});
