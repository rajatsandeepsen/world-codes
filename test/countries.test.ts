import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
	countries,
	countryCodes,
	getCountry,
	isCountryCode,
	searchCountries,
	toAlpha2,
	toAlpha3,
	toNumeric,
} from "../src/countries";

describe("countries", () => {
	it("lists", () => {
		assert.equal(countries.length, 249);
		assert.equal(countryCodes.length, 249);
		assert.equal(countryCodes[0], "AD");
	});

	it("getCountry by alpha-2, alpha-3 and numeric, any case", () => {
		const india = getCountry("IN");
		assert.equal(india.name, "India");
		assert.equal(india.nativeName, "भारत");
		assert.equal(india.flag, "🇮🇳");
		assert.equal(india.capital, "New Delhi");
		assert.equal(india.continent, "Asia");
		assert.deepEqual(india.currencies, ["INR"]);
		assert.deepEqual(india.phones, ["91"]);
		assert.deepEqual(india.languages, ["hi", "en"]);
		assert.ok(india.otherLanguages.includes("ta"));

		assert.equal(getCountry("IND"), india);
		assert.equal(getCountry("356"), india);
		assert.equal(getCountry("in"), india);
		assert.equal(getCountry("ind"), india);
	});

	it("getCountry returns undefined for junk", () => {
		assert.equal(getCountry("ZZ"), undefined);
		assert.equal(getCountry(""), undefined);
		assert.equal(getCountry(null), undefined);
		assert.equal(getCountry(undefined), undefined);
	});

	it("isCountryCode is strict", () => {
		assert.ok(isCountryCode("IN"));
		assert.ok(!isCountryCode("in"));
		assert.ok(!isCountryCode("IND"));
		assert.ok(!isCountryCode(356));
		assert.ok(!isCountryCode(undefined));
	});

	it("converts between formats", () => {
		assert.equal(toAlpha3("US"), "USA");
		assert.equal(toAlpha2("USA"), "US");
		assert.equal(toAlpha2("840"), "US");
		assert.equal(toNumeric("us"), "840");
		assert.equal(toNumeric("nope"), undefined);
		assert.equal(toNumeric("AQ"), "010", "keeps leading zeros");
	});

	it("multi-currency and special cases", () => {
		assert.deepEqual(getCountry("PA").currencies, ["PAB", "USD"]);
		assert.deepEqual(getCountry("AQ").currencies, []);
		assert.deepEqual(getCountry("AQ").languages, []);
		assert.deepEqual(getCountry("CH").languages, ["de", "gsw", "fr", "it"]);
	});

	describe("searchCountries", () => {
		it("exact code beats name matches", () => {
			assert.equal(searchCountries("in")[0].code, "IN");
			assert.equal(searchCountries("us")[0].code, "US");
			assert.equal(searchCountries("usa")[0].code, "US");
			assert.equal(searchCountries("840")[0].code, "US");
		});

		it("by name, prefix and substring", () => {
			assert.equal(searchCountries("india")[0].code, "IN");
			const kingdom = searchCountries("kingdom").map((c) => c.code);
			assert.ok(kingdom.includes("GB"));
			assert.ok(searchCountries("land").length > 10);
		});

		it("by native name and capital", () => {
			assert.equal(searchCountries("deutschland")[0].code, "DE");
			assert.equal(searchCountries("भारत")[0].code, "IN");
			assert.equal(searchCountries("new delhi")[0].code, "IN");
		});

		it("ignores case and diacritics", () => {
			assert.equal(searchCountries("COTE D")[0].code, "CI");
			assert.equal(searchCountries("curacao")[0].code, "CW");
			assert.equal(searchCountries("reunion")[0].code, "RE");
		});

		it("limit and empty query", () => {
			assert.equal(searchCountries("a", { limit: 5 }).length, 5);
			assert.deepEqual(searchCountries(""), []);
			assert.deepEqual(searchCountries("   "), []);
			assert.deepEqual(searchCountries("qqqqq"), []);
		});
	});
});
