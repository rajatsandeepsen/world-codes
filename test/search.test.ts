import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { search } from "../src/search";

describe("search (all datasets)", () => {
	it("returns a bucket per dataset", () => {
		const r = search("india");
		assert.equal(r.countries[0].code, "IN");
		assert.equal(r.phones[0].code, "91");
		assert.equal(
			r.currencies[0].code,
			"INR",
			'"Indian Rupee" starts with india',
		);
		assert.deepEqual(r.languages, []);
	});

	it("finds a TLD", () => {
		assert.equal(search(".in").tlds[0].code, "in");
		assert.equal(search("gb").tlds[0].code, "uk");
	});

	it("one query hits several datasets", () => {
		const r = search("dollar", { limit: 5 });
		assert.equal(r.currencies.length, 5);
		assert.deepEqual(r.countries, []);
	});

	it("limit applies per dataset, empty query is empty", () => {
		const r = search("a", { limit: 2 });
		assert.ok(r.countries.length <= 2 && r.currencies.length <= 2);
		assert.deepEqual(search(""), {
			countries: [],
			currencies: [],
			languages: [],
			phones: [],
			tlds: [],
		});
	});
});
