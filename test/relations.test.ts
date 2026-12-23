import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { getCountry } from "../src/countries";
import { getCurrency } from "../src/currencies";
import {
	findCountryByDomain,
	findCountryByPhone,
	getCountryCurrencies,
	getCountryDetails,
	getCountryLanguages,
	getCountryPhones,
	getCountryTlds,
	getCurrencyCountries,
	getLanguageCountries,
	getPhoneCountries,
	getTldCountry,
	isPossiblePhone,
} from "../src/relations";

const codes = (list: { code: string }[]) => list.map((x) => x.code);

describe("country -> other codes", () => {
	it("currencies", () => {
		assert.deepEqual(codes(getCountryCurrencies("IN")), ["INR"]);
		assert.deepEqual(
			codes(getCountryCurrencies("IND")),
			["INR"],
			"any country format",
		);
		assert.deepEqual(codes(getCountryCurrencies("PA")), ["PAB", "USD"]);
		assert.equal(getCountryCurrencies("IN")[0].symbol, "₹");
		assert.deepEqual(getCountryCurrencies("ZZ"), []);
	});

	it("languages", () => {
		const { primary, other } = getCountryLanguages("IN");
		assert.deepEqual(codes(primary), ["hi", "en"]);
		assert.equal(primary[0].name, "Hindi");
		assert.ok(codes(other).includes("ta"));
		assert.deepEqual(getCountryLanguages("ZZ"), { primary: [], other: [] });
	});

	it("phones", () => {
		assert.deepEqual(codes(getCountryPhones("IN")), ["91"]);
		assert.equal(getCountryPhones("US")[0].dial, "+1");
		assert.deepEqual(getCountryPhones("ZZ"), []);
	});

	it("tlds: ASCII first, then internationalized ones", () => {
		const india = getCountryTlds("IN");
		assert.equal(india[0].code, "in");
		assert.ok(india.length > 10 && india.slice(1).every((t) => t.idn));
		assert.deepEqual(codes(getCountryTlds("GB")), ["uk"]);
		assert.deepEqual(codes(getCountryTlds("GBR")), ["uk"], "any format");
		assert.deepEqual(getCountryTlds("EH"), [], "never delegated");
		assert.deepEqual(getCountryTlds("ZZ"), []);
	});

	it("details resolves everything in one call", () => {
		const d = getCountryDetails("IN");
		assert.equal(d.name, "India");
		assert.equal(d.flag, "🇮🇳");
		assert.equal(d.currencies[0].name, "Indian Rupee");
		assert.equal(d.phones[0].dial, "+91");
		assert.equal(d.tlds[0].domain, ".in");
		assert.equal(d.languages[0].nativeName, "हिन्दी");
		assert.ok(d.otherLanguages.length > 5);
		assert.equal(getCountryDetails("ZZ"), undefined);
		assert.equal(getCountryDetails("356").code, "IN");
	});
});

describe("other codes -> country", () => {
	it("currency", () => {
		const eur = codes(getCurrencyCountries("EUR"));
		for (const c of ["DE", "FR", "IT", "ES", "HR", "BG", "VA", "ME"]) {
			assert.ok(eur.includes(c), c);
		}
		assert.ok(!eur.includes("GB"));
		assert.deepEqual(
			codes(getCurrencyCountries("INR")),
			["IN", "BT"],
			"Bhutan also accepts the rupee, but India issues it",
		);
		assert.deepEqual(
			codes(getCurrencyCountries("356")),
			["IN", "BT"],
			"numeric works too",
		);
		assert.ok(codes(getCurrencyCountries("USD")).includes("PA"));
		assert.deepEqual(getCurrencyCountries("ZZZ"), []);
		assert.deepEqual(getCurrencyCountries("XAU"), []);
	});

	it("currency: the issuing country comes first, the rest A-Z", () => {
		const first = (currency: string) =>
			getCurrencyCountries(currency)[0].code;
		assert.equal(first("USD"), "US", "not American Samoa");
		assert.equal(first("EUR"), "DE", "not Andorra");
		assert.equal(first("GBP"), "GB", "not Guernsey");
		assert.equal(first("AUD"), "AU", "not Christmas Island");
		assert.equal(first("XOF"), "SN");
		assert.equal(first("XAF"), "CM");
		assert.equal(first("XCD"), "KN");
		assert.equal(first("XCG"), "CW");
		assert.equal(first("XPF"), "PF");
		const rest = codes(getCurrencyCountries("EUR")).slice(1);
		assert.deepEqual(rest, [...rest].sort(), "rest stays alphabetical");
		for (const currency of ["USD", "EUR", "AUD", "XOF", "INR"]) {
			assert.equal(
				getCurrencyCountries(currency)[0].code,
				getCurrency(currency)?.main,
				currency,
			);
		}
	});

	it("language", () => {
		const es = codes(getLanguageCountries("es", { primary: true }));
		assert.ok(es.includes("ES") && es.includes("MX") && es.includes("AR"));
		assert.ok(!es.includes("US"));
		assert.ok(
			codes(getLanguageCountries("es")).includes("US"),
			"other languages count by default",
		);
		assert.ok(codes(getLanguageCountries("hi")).includes("IN"));
		assert.deepEqual(
			codes(getLanguageCountries("en-GB", { primary: true })),
			codes(getLanguageCountries("en", { primary: true })),
			"locale falls back to language",
		);
		assert.deepEqual(getLanguageCountries("xx"), []);
	});

	it("language: official-language countries come first", () => {
		const all = codes(getLanguageCountries("en"));
		const primary = codes(getLanguageCountries("en", { primary: true }));
		assert.deepEqual(all.slice(0, primary.length), primary);
	});

	it("phone", () => {
		assert.deepEqual(codes(getPhoneCountries("+91")), ["IN"]);
		assert.deepEqual(codes(getPhoneCountries(91)), ["IN"]);
		const nanp = codes(getPhoneCountries("+1"));
		assert.equal(nanp[0], "US", "main country first");
		assert.ok(nanp.includes("CA") && nanp.includes("JM"));
		assert.equal(codes(getPhoneCountries("44"))[0], "GB");
		assert.deepEqual(getPhoneCountries("999"), []);
	});

	it("tld", () => {
		assert.equal(getTldCountry(".uk")?.code, "GB");
		assert.equal(getTldCountry("भारत")?.code, "IN");
		assert.equal(getTldCountry(".com"), undefined);
	});

	it("findCountryByDomain", () => {
		const hit = findCountryByDomain("https://shop.example.co.in/cart");
		assert.equal(hit?.country.code, "IN");
		assert.equal(hit?.tld.domain, ".in");
		assert.equal(
			findCountryByDomain("me@example.co.uk")?.country.code,
			"GB",
		);
		assert.equal(findCountryByDomain("example.com"), undefined);
		assert.equal(findCountryByDomain("example.eu"), undefined);
	});

	it("findCountryByPhone", () => {
		const m = findCountryByPhone("+91 98765 43210");
		assert.equal(m?.country.code, "IN");
		assert.equal(m?.phone.dial, "+91");
		assert.equal(m?.national, "9876543210");
		assert.deepEqual(codes(m?.candidates ?? []), ["IN"]);

		const uk = findCountryByPhone("+442071838750");
		assert.equal(uk?.country.code, "GB");
		assert.ok(codes(uk?.candidates ?? []).includes("JE"));

		assert.equal(findCountryByPhone("98765 43210"), undefined);
	});
});

describe("phone lengths", () => {
	it("lives on the country", () => {
		assert.deepEqual(getCountry("IN").phoneLengths, [10]);
		assert.deepEqual(getCountry("US").phoneLengths, [10]);
		assert.deepEqual(getCountry("GB").phoneLengths, [9, 10]);
		assert.deepEqual(getCountry("AQ").phoneLengths, []);
	});

	it("isPossiblePhone checks the national length", () => {
		assert.equal(isPossiblePhone("+91 98765 43210"), true);
		assert.equal(isPossiblePhone("+91 98765 4321"), false, "too short");
		assert.equal(isPossiblePhone("+91 98765 432100"), false, "too long");
		assert.equal(isPossiblePhone("+1 (202) 555-0123"), true);
		assert.equal(isPossiblePhone("+1 202 555"), false);
		assert.equal(isPossiblePhone("0091 9876543210"), true, "00 prefix");
		assert.equal(isPossiblePhone("9876543210"), false, "no calling code");
		assert.equal(
			isPossiblePhone("+999 123"),
			false,
			"unknown calling code",
		);
	});

	it("isPossiblePhone can pin a country that shares the calling code", () => {
		// 9 digits is fine for GB but not GG ([10] only)
		assert.equal(isPossiblePhone("+44 207183875"), true);
		assert.equal(isPossiblePhone("+44 207183875", "GB"), true);
		assert.equal(isPossiblePhone("+44 207183875", "GG"), false);
		assert.equal(isPossiblePhone("+44 7911123456", "GG"), true);
		assert.equal(
			isPossiblePhone("+44 7911123456", "IN"),
			false,
			"wrong code",
		);
		assert.equal(isPossiblePhone("+44 7911123456", "ZZ"), false);
		assert.equal(isPossiblePhone("+44 7911123456", "GBR"), true, "alpha-3");
	});
});

describe("round trips", () => {
	it("every country's codes point back at it", () => {
		for (const code of ["IN", "US", "GB", "CH", "ZW", "JP", "BR", "AE"]) {
			const d = getCountryDetails(code as "IN");
			for (const cur of d.currencies) {
				assert.ok(
					codes(getCurrencyCountries(cur.code)).includes(code),
					`${code}/${cur.code}`,
				);
			}
			for (const lang of d.languages) {
				assert.ok(
					codes(
						getLanguageCountries(lang.code, { primary: true }),
					).includes(code),
					`${code}/${lang.code}`,
				);
			}
			for (const phone of d.phones) {
				assert.ok(
					codes(getPhoneCountries(phone.code)).includes(code),
					`${code}/+${phone.code}`,
				);
			}
			for (const tld of d.tlds)
				assert.equal(getTldCountry(tld.code)?.code, code, tld.code);
		}
	});
});
