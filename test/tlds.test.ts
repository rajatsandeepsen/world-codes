import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
	getTld,
	isTldCode,
	parseTld,
	searchTlds,
	tldCodes,
	tlds,
} from "../src/tlds";

describe("tlds", () => {
	it("lists", () => {
		assert.ok(tlds.length > 290);
		assert.equal(tlds.length, tldCodes.length);
		assert.ok(tlds.some((t) => t.idn));
	});

	it("getTld accepts every way people write a TLD", () => {
		const india = getTld("in");
		assert.equal(india.domain, ".in");
		assert.equal(india.country, "IN");
		assert.equal(india.idn, false);
		for (const form of [".in", ".IN", "IN", " .in ", ".in\u200f"])
			assert.equal(getTld(form), india, form);
	});

	it("internationalized domains: unicode and punycode both work", () => {
		const bharat = getTld("xn--h2brj9c");
		assert.equal(bharat.domain, ".भारत");
		assert.equal(bharat.country, "IN");
		assert.equal(bharat.idn, true);
		assert.equal(getTld(".भारत"), bharat);
		assert.equal(getTld("भारत"), bharat);
		assert.equal(getTld("\u200f.مصر\u200e")?.country, "EG", "bidi marks");
		assert.equal(getTld(".рф")?.country, "RU");
		assert.equal(getTld(".中国")?.country, "CN");
	});

	it("exceptions to 'tld = alpha-2'", () => {
		assert.equal(getTld(".uk").country, "GB");
		assert.equal(getTld(".gb"), undefined, "reserved, never delegated");
		for (const notACountry of ["eu", "su", "ac", "com", "dev", "org"])
			assert.equal(getTld(notACountry), undefined, notACountry);
	});

	it("unknown", () => {
		assert.equal(getTld("zz"), undefined);
		assert.equal(getTld(""), undefined);
		assert.equal(getTld(null), undefined);
		assert.ok(isTldCode("in"));
		assert.ok(isTldCode("xn--h2brj9c"));
		assert.ok(!isTldCode(".in"));
		assert.ok(!isTldCode("IN"));
		assert.ok(!isTldCode(91));
	});

	it("search by code, domain, unicode label or country", () => {
		assert.equal(searchTlds("in")[0].code, "in");
		assert.equal(searchTlds(".in")[0].code, "in");
		assert.equal(searchTlds("भारत")[0].country, "IN");
		assert.ok(searchTlds("IN").some((t) => t.code === "xn--h2brj9c"));
		assert.equal(searchTlds("gb")[0].code, "uk", "matches the country");
		assert.equal(searchTlds("in", { limit: 2 }).length, 2);
		assert.deepEqual(searchTlds(""), []);
	});

	it("parseTld reads hosts, URLs and emails", () => {
		const cases: [string, string | undefined][] = [
			["example.in", "in"],
			["EXAMPLE.CO.UK", "uk"],
			["https://shop.example.co.in/cart?x=1#top", "in"],
			["http://user:pass@example.de:8080/a/b", "de"],
			["me@mail.example.fr", "fr"],
			["mailto:me@example.jp", "jp"],
			["example.in.", "in"],
			["  example.in  ", "in"],
			["पता.भारत", "xn--h2brj9c"],
			["https://مثال.مصر/path", "xn--wgbh1c"],
			["example.xn--h2brj9c", "xn--h2brj9c"],
			["example.com", undefined],
			["example.eu", undefined],
			["localhost", undefined],
			["in", undefined],
			["192.168.0.1", undefined],
			["", undefined],
		];
		for (const [input, expected] of cases)
			assert.equal(parseTld(input)?.code, expected, input);
	});
});
