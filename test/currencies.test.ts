import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
	currencies,
	currencyCodes,
	getCurrency,
	isCurrencyCode,
	searchCurrencies,
} from "../src/currencies";

describe("currencies", () => {
	it("main is the issuing country, like Phone.main", () => {
		assert.equal(getCurrency("INR").main, "IN");
		assert.equal(getCurrency("USD").main, "US");
		assert.equal(getCurrency("EUR").main, "DE");
		assert.equal(getCurrency("XOF").main, "SN");
		assert.equal(getCurrency("XAU").main, undefined, "gold has no country");
		assert.equal(getCurrency("XXX").main, undefined);
	});

	it("lists", () => {
		assert.ok(currencies.length > 150);
		assert.equal(currencies.length, currencyCodes.length);
	});

	it("getCurrency by code and numeric", () => {
		const inr = getCurrency("INR");
		assert.equal(inr.name, "Indian Rupee");
		assert.equal(inr.symbol, "₹");
		assert.equal(inr.numeric, "356");
		assert.equal(inr.digits, 2);
		assert.equal(inr.type, "fiat");
		assert.equal(getCurrency("356"), inr);
		assert.equal(getCurrency("inr"), inr);
	});

	it("symbols", () => {
		assert.equal(getCurrency("USD").symbol, "$");
		assert.equal(getCurrency("CAD").symbol, "CA$");
		assert.equal(getCurrency("CAD").narrowSymbol, "$");
		assert.equal(getCurrency("EUR").symbol, "€");
		assert.equal(getCurrency("JPY").symbol, "¥");
		assert.equal(
			getCurrency("KWD").symbol,
			"KWD",
			"falls back to the code",
		);
	});

	it("minor units", () => {
		assert.equal(getCurrency("JPY").digits, 0);
		assert.equal(getCurrency("KWD").digits, 3);
		assert.equal(getCurrency("USD").digits, 2);
	});

	it("non-money codes are typed", () => {
		assert.equal(getCurrency("XAU").type, "metal");
		assert.equal(getCurrency("USN").type, "fund");
		assert.equal(getCurrency("XXX").type, "special");
	});

	it("unknown", () => {
		assert.equal(getCurrency("ZZZ"), undefined);
		assert.equal(getCurrency(null), undefined);
		assert.ok(isCurrencyCode("INR"));
		assert.ok(!isCurrencyCode("inr"));
		assert.ok(!isCurrencyCode("BGN"));
	});

	it("search", () => {
		assert.equal(searchCurrencies("inr")[0].code, "INR");
		assert.equal(searchCurrencies("₹")[0].code, "INR");
		assert.equal(searchCurrencies("euro")[0].code, "EUR");
		assert.ok(searchCurrencies("rupee").some((c) => c.code === "INR"));
		assert.ok(searchCurrencies("dollar").length > 10);
		assert.equal(searchCurrencies("840")[0].code, "USD");
		assert.equal(searchCurrencies("dollar", { limit: 3 }).length, 3);
	});
});
