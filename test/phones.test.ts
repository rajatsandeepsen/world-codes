import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
	getPhone,
	isPhoneCode,
	parsePhone,
	phoneCodes,
	phones,
	searchPhones,
} from "../src/phones";

describe("phones", () => {
	it("lists", () => {
		assert.ok(phones.length > 190);
		assert.equal(phones.length, phoneCodes.length);
	});

	it("getPhone accepts 91, +91 and 91 as a number", () => {
		const p = getPhone("91");
		assert.equal(p.name, "India");
		assert.equal(p.dial, "+91");
		assert.equal(p.main, "IN");
		assert.equal(getPhone("+91"), p);
		assert.equal(getPhone(91), p);
		assert.equal(getPhone(" +91 "), p);
	});

	it("shared codes use the zone name", () => {
		assert.equal(getPhone("1").name, "North America (NANP)");
		assert.equal(getPhone("1").main, "US");
		assert.equal(getPhone("44").main, "GB");
	});

	it("unknown", () => {
		assert.equal(getPhone("999"), undefined);
		assert.equal(getPhone(null), undefined);
		assert.ok(isPhoneCode("91"));
		assert.ok(!isPhoneCode("+91"));
		assert.ok(!isPhoneCode(91));
	});

	it("search by number or name", () => {
		assert.equal(searchPhones("+91")[0].code, "91");
		assert.equal(searchPhones("91")[0].code, "91");
		assert.equal(searchPhones("india")[0].code, "91");
		assert.equal(searchPhones("+44")[0].code, "44");
	});

	it("parsePhone splits calling code and national number", () => {
		const m = parsePhone("+91 98765-43210");
		assert.equal(m?.phone.code, "91");
		assert.equal(m?.national, "9876543210");
		assert.equal(parsePhone("0091 98765 43210")?.national, "9876543210");
		assert.equal(parsePhone("+14155552671")?.phone.code, "1");
		assert.equal(parsePhone("+442071838750")?.phone.code, "44");
		assert.equal(parsePhone("+971501234567")?.phone.code, "971");
	});

	it("parsePhone rejects what is not E.164", () => {
		assert.equal(parsePhone("9876543210"), undefined);
		assert.equal(parsePhone("+0123456"), undefined);
		assert.equal(parsePhone("+"), undefined);
		assert.equal(parsePhone(""), undefined);
		assert.equal(
			parsePhone("+1234567890123456"),
			undefined,
			"over 15 digits",
		);
	});
});
