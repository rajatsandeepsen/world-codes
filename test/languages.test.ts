import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
	getLanguage,
	isLanguageCode,
	languageCodes,
	languages,
	searchLanguages,
} from "../src/languages";

describe("languages", () => {
	it("lists", () => {
		assert.ok(languages.length > 180);
		assert.equal(languages.length, languageCodes.length);
	});

	it("getLanguage", () => {
		const hi = getLanguage("hi");
		assert.equal(hi.name, "Hindi");
		assert.equal(hi.nativeName, "हिन्दी");
		assert.equal(hi.direction, "ltr");
		assert.equal(getLanguage("ar").direction, "rtl");
	});

	it("falls back from locale to language, any case, - or _", () => {
		const en = getLanguage("en");
		assert.equal(getLanguage("en-US"), en);
		assert.equal(getLanguage("EN_us"), en);
		assert.equal(getLanguage("EN"), en);
		assert.equal(getLanguage("zh-Hant-TW")?.code, "zh-Hant");
		assert.equal(getLanguage("zh-hant")?.code, "zh-Hant");
		assert.equal(getLanguage("zh-CN")?.code, "zh");
	});

	it("unknown", () => {
		assert.equal(getLanguage("xx"), undefined);
		assert.equal(getLanguage("not a tag"), undefined);
		assert.equal(getLanguage(""), undefined);
		assert.ok(isLanguageCode("zh-Hant"));
		assert.ok(!isLanguageCode("en-US"), "locales are not language codes");
		assert.ok(!isLanguageCode("EN"));
	});

	it("search by code, English name and native name", () => {
		assert.equal(searchLanguages("hi")[0].code, "hi");
		assert.equal(searchLanguages("hindi")[0].code, "hi");
		assert.equal(searchLanguages("हिन्दी")[0].code, "hi");
		assert.equal(searchLanguages("español")[0].code, "es");
		assert.equal(searchLanguages("espanol")[0].code, "es");
		assert.equal(searchLanguages("deutsch")[0].code, "de");
	});
});
