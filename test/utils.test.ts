import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
	alpha2Regex,
	alpha3Regex,
	bcp47Regex,
	callingCodeRegex,
	countryNumericRegex,
	countryToFlag,
	currencyCodeRegex,
	e164Regex,
	flagToCountry,
	isBcp47,
	isE164,
	isFlagEmoji,
	normalizeE164,
	parseLocale,
	toLocale,
} from "../src/utils";

describe("regex", () => {
	it("code shapes", () => {
		assert.ok(
			alpha2Regex.test("IN") &&
				!alpha2Regex.test("in") &&
				!alpha2Regex.test("IND"),
		);
		assert.ok(alpha3Regex.test("IND") && !alpha3Regex.test("IN"));
		assert.ok(
			countryNumericRegex.test("356") && !countryNumericRegex.test("35"),
		);
		assert.ok(
			currencyCodeRegex.test("INR") && !currencyCodeRegex.test("inr"),
		);
		assert.ok(callingCodeRegex.test("91") && callingCodeRegex.test("+1"));
		assert.ok(
			!callingCodeRegex.test("0") && !callingCodeRegex.test("1234"),
		);
	});

	it("E.164", () => {
		for (const ok of [
			"+919876543210",
			"+14155552671",
			"+12",
			"+123456789012345",
		]) {
			assert.ok(e164Regex.test(ok) && isE164(ok), ok);
		}
		for (const bad of [
			"919876543210",
			"+0919876",
			"+1",
			"+1234567890123456",
			"+91 98765",
			"+91-98765",
			"",
		]) {
			assert.ok(!isE164(bad), bad);
		}
		assert.ok(!isE164(undefined));
	});

	it("BCP 47", () => {
		for (const ok of [
			"en",
			"en-US",
			"en-us",
			"zh-Hant",
			"zh-Hant-TW",
			"es-419",
			"de-CH-1996",
			"sr-Latn-RS",
			"en-u-ca-gregory",
			"x-private",
			"yue",
			"fil-PH",
		]) {
			assert.ok(bcp47Regex.test(ok) && isBcp47(ok), ok);
		}
		for (const bad of [
			"",
			"e",
			"en_US",
			"en-",
			"-en",
			"en--US",
			"english-us-x",
			"123",
			"en-US-",
		]) {
			assert.ok(!isBcp47(bad), bad);
		}
	});

	it("BCP 47 agrees with Intl.Locale on well-formed tags", () => {
		for (const tag of [
			"en-US",
			"zh-Hant-TW",
			"sr-Latn-RS",
			"es-419",
			"pt-BR",
		]) {
			assert.equal(
				new Intl.Locale(tag).toString().toLowerCase(),
				tag.toLowerCase(),
			);
			assert.ok(isBcp47(tag));
		}
	});
});

describe("flag", () => {
	it("country <-> flag", () => {
		assert.equal(countryToFlag("IN"), "🇮🇳");
		assert.equal(countryToFlag("us"), "🇺🇸");
		assert.equal(countryToFlag("USA"), undefined);
		assert.equal(countryToFlag("1N"), undefined);
		assert.equal(flagToCountry("🇮🇳"), "IN");
		assert.equal(flagToCountry("🏳️"), undefined);
		assert.equal(flagToCountry("IN"), undefined);
		assert.ok(
			isFlagEmoji("🇮🇳") && !isFlagEmoji("IN") && !isFlagEmoji("🇮🇳🇮🇳"),
		);
	});
});

describe("normalizeE164", () => {
	it("cleans human formatting", () => {
		assert.equal(normalizeE164("+91 98765-43210"), "+919876543210");
		assert.equal(normalizeE164("0091 (98765) 43210"), "+919876543210");
		assert.equal(normalizeE164("  +1 (415) 555-2671 "), "+14155552671");
		assert.equal(normalizeE164("+44.20.7183.8750"), "+442071838750");
	});

	it("needs an international prefix", () => {
		assert.equal(normalizeE164("9876543210"), undefined);
		assert.equal(normalizeE164("098765 43210"), undefined);
		assert.equal(normalizeE164("+0 123"), undefined);
		assert.equal(normalizeE164(""), undefined);
	});
});

describe("locale", () => {
	it("parseLocale", () => {
		assert.deepEqual(parseLocale("en"), { language: "en" });
		assert.deepEqual(parseLocale("en-us"), {
			language: "en",
			region: "US",
		});
		assert.deepEqual(parseLocale("zh_hant_tw"), {
			language: "zh",
			script: "Hant",
			region: "TW",
		});
		assert.deepEqual(parseLocale("es-419"), {
			language: "es",
			region: "419",
		});
		assert.deepEqual(parseLocale("sr-Latn"), {
			language: "sr",
			script: "Latn",
		});
		assert.equal(parseLocale("x-private"), undefined);
		assert.equal(parseLocale("not a tag"), undefined);
	});

	it("toLocale", () => {
		assert.equal(toLocale("hi", "in"), "hi-IN");
		assert.equal(toLocale("zh-Hant", "TW"), "zh-Hant-TW");
		assert.equal(toLocale("en"), "en");
	});
});
