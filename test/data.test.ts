import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { domainToASCII, domainToUnicode } from "node:url";
import countries from "../data/countries.json";
import currencies from "../data/currencies.json";
import languages from "../data/languages.json";
import phones from "../data/phones.json";
import tlds from "../data/tlds.json";
import { renderCodes } from "../scripts/codegen";

const unique = (values: string[]) => new Set(values).size === values.length;
const sorted = (values: string[]) =>
	[...values].sort().join() === values.join();

describe("data/countries.json", () => {
	it("has all 249 ISO 3166-1 countries, sorted, unique", () => {
		assert.equal(countries.length, 249);
		const codes = countries.map((c) => c.code);
		assert.ok(unique(codes));
		assert.ok(sorted(codes));
		assert.ok(unique(countries.map((c) => c.alpha3)));
		assert.ok(unique(countries.map((c) => c.numeric)));
	});

	it("has well-formed codes", () => {
		for (const c of countries) {
			assert.match(c.code, /^[A-Z]{2}$/, c.code);
			assert.match(c.alpha3, /^[A-Z]{3}$/, c.code);
			assert.match(c.numeric, /^\d{3}$/, c.code);
			assert.ok(c.name.length > 0, c.code);
			assert.ok(c.continent, c.code);
		}
	});

	it("flag is derived from the code", () => {
		for (const c of countries) {
			const expected = String.fromCodePoint(
				...[...c.code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65),
			);
			assert.equal(c.flag, expected, c.code);
		}
	});

	it("every reference resolves", () => {
		const currencyCodes = new Set(currencies.map((c) => c.code));
		const languageCodes = new Set(languages.map((l) => l.code));
		const phoneCodes = new Set(phones.map((p) => p.code));
		for (const c of countries) {
			for (const x of c.currencies)
				assert.ok(currencyCodes.has(x), `${c.code} -> ${x}`);
			for (const x of [...c.languages, ...c.otherLanguages]) {
				assert.ok(languageCodes.has(x), `${c.code} -> ${x}`);
			}
			assert.ok(c.phones.length > 0, `${c.code} has no phone code`);
			for (const x of c.phones)
				assert.ok(phoneCodes.has(x), `${c.code} -> +${x}`);
		}
	});

	it("phone lengths are ascending national lengths", () => {
		const none = countries
			.filter((c) => c.phoneLengths.length === 0)
			.map((c) => c.code);
		assert.deepEqual(none, ["AQ", "BV", "GS", "HM", "PN", "TF", "UM"]);
		for (const c of countries) {
			const sorted = [...new Set(c.phoneLengths)].sort((a, b) => a - b);
			assert.deepEqual(c.phoneLengths, sorted, c.code);
			for (const n of c.phoneLengths) {
				assert.ok(
					Number.isInteger(n) && n >= 1 && n <= 15,
					`${c.code} ${n}`,
				);
			}
		}
	});

	it("only lists real money as a country's currency", () => {
		const fiat = new Set(
			currencies.filter((c) => c.type === "fiat").map((c) => c.code),
		);
		for (const c of countries) {
			for (const x of c.currencies)
				assert.ok(fiat.has(x), `${c.code} -> ${x}`);
		}
	});

	it("never repeats a language, and primary / other never overlap", () => {
		for (const c of countries) {
			const all = [...c.languages, ...c.otherLanguages];
			assert.ok(unique(all), c.code);
			assert.ok(!all.includes("und"), c.code);
		}
	});

	it("reflects 2026 reality", () => {
		const by = Object.fromEntries(countries.map((c) => [c.code, c]));
		assert.deepEqual(by.BG.currencies, ["EUR"]);
		assert.deepEqual(by.CW.currencies, ["XCG"]);
		assert.deepEqual(by.HR.currencies, ["EUR"]);
	});
});

describe("data/currencies.json", () => {
	it("is sorted, unique and well-formed", () => {
		const codes = currencies.map((c) => c.code);
		assert.ok(unique(codes));
		assert.ok(sorted(codes));
		assert.ok(unique(currencies.map((c) => c.numeric)));
		for (const c of currencies) {
			assert.match(c.code, /^[A-Z]{3}$/);
			assert.match(c.numeric, /^\d{3}$/);
			assert.ok(Number.isInteger(c.digits) && c.digits >= 0, c.code);
			assert.ok(c.name && c.symbol, c.code);
		}
	});

	it("main is a real country that uses the currency", () => {
		const codes = new Set(countries.map((c) => c.code));
		for (const c of currencies as {
			code: string;
			type: string;
			main?: string;
		}[]) {
			if (
				c.type === "metal" ||
				c.type === "special" ||
				c.code === "XAD"
			) {
				assert.equal(c.main, undefined, c.code);
				continue;
			}
			assert.ok(c.main && codes.has(c.main), `${c.code} main ${c.main}`);
			const users = countries.filter((x) =>
				(x.currencies as string[]).includes(c.code),
			);
			// SVC and VED are real national currencies no country lists as legal tender today.
			if (users.length)
				assert.ok(
					users.some((x) => x.code === c.main),
					`${c.code}: main ${c.main} does not use it`,
				);
		}
	});

	it("main is the code's own country prefix, except the multinational ones", () => {
		const multinational = ["EUR", "XAF", "XCD", "XCG", "XOF", "XPF"];
		for (const c of currencies as { code: string; main?: string }[]) {
			if (!c.main) continue;
			if (multinational.includes(c.code))
				assert.notEqual(c.main, c.code.slice(0, 2), c.code);
			else assert.equal(c.main, c.code.slice(0, 2), c.code);
		}
	});

	it("drops withdrawn codes", () => {
		const codes = currencies.map((c) => c.code);
		for (const gone of ["ANG", "BGN", "CUC", "HRK"]) {
			assert.ok(!codes.includes(gone), gone);
		}
	});
});

describe("data/languages.json", () => {
	it("is sorted, unique and well-formed", () => {
		const codes = languages.map((l) => l.code);
		assert.ok(unique(codes));
		assert.ok(sorted(codes));
		for (const l of languages) {
			assert.match(l.code, /^[a-z]{2,3}(-[A-Z][a-z]{3})?$/, l.code);
			assert.ok(l.name, l.code);
			assert.ok(l.direction === "ltr" || l.direction === "rtl", l.code);
		}
	});

	it("has the right text direction", () => {
		const dir = Object.fromEntries(
			languages.map((l) => [l.code, l.direction]),
		);
		for (const rtl of ["ar", "he", "fa", "ur"])
			assert.equal(dir[rtl], "rtl", rtl);
		for (const ltr of ["en", "hi", "zh", "ja"])
			assert.equal(dir[ltr], "ltr", ltr);
	});
});

describe("data/phones.json", () => {
	it("is unique, numerically sorted and consistent", () => {
		const codes = phones.map((p) => p.code);
		assert.ok(unique(codes));
		assert.deepEqual(
			codes,
			[...codes].sort((a, b) => Number(a) - Number(b)),
		);
		const countryCodes = new Set(countries.map((c) => c.code));
		for (const p of phones) {
			assert.match(p.code, /^[1-9]\d{0,2}$/);
			assert.equal(p.dial, `+${p.code}`);
			assert.ok(countryCodes.has(p.main), p.code);
			assert.ok(p.name, p.code);
		}
	});

	it("is prefix-free, so a number maps to exactly one code", () => {
		const codes = phones.map((p) => p.code);
		for (const a of codes) {
			for (const b of codes) {
				if (a !== b)
					assert.ok(!b.startsWith(a), `+${a} is a prefix of +${b}`);
			}
		}
	});

	it("every code belongs to at least one country, and main is one of them", () => {
		for (const p of phones) {
			const owners = countries.filter((c) => c.phones.includes(p.code));
			assert.ok(owners.length > 0, `+${p.code} has no country`);
			assert.ok(
				owners.some((c) => c.code === p.main),
				`+${p.code} main ${p.main} does not use it`,
			);
		}
	});
});

describe("data/tlds.json", () => {
	const countryCodes = new Set(countries.map((c) => c.code));

	it("is sorted, unique and well-formed", () => {
		const codes = tlds.map((t) => t.code);
		assert.ok(unique(codes));
		assert.ok(sorted(codes));
		assert.ok(unique(tlds.map((t) => t.domain)));
		for (const t of tlds) {
			assert.match(t.code, /^([a-z]{2}|xn--[a-z\d-]+)$/, t.code);
			assert.ok(countryCodes.has(t.country), t.code);
			assert.equal(t.idn, t.code.startsWith("xn--"), t.code);
		}
	});

	it("domain is the Unicode form of code", () => {
		for (const t of tlds) {
			assert.ok(t.domain.startsWith("."), t.code);
			assert.equal(t.domain, `.${domainToUnicode(t.code)}`, t.code);
			assert.equal(domainToASCII(t.domain.slice(1)), t.code, t.code);
		}
	});

	it("an ASCII TLD is its country's alpha-2, except .uk", () => {
		for (const t of tlds.filter((x) => !x.idn)) {
			const expected = t.code === "uk" ? "GB" : t.code.toUpperCase();
			assert.equal(t.country, expected, t.code);
		}
	});

	it("only five countries have no TLD (never delegated by IANA)", () => {
		const have = new Set(tlds.map((t) => t.country));
		const none = countries.filter((c) => !have.has(c.code));
		assert.deepEqual(
			none.map((c) => c.code),
			["BL", "BQ", "EH", "MF", "UM"],
		);
	});
});

describe("src/codes.ts", () => {
	it("is in sync with data/ (run `bun run generate`)", () => {
		const onDisk = readFileSync(
			new URL("../src/codes.ts", import.meta.url),
			"utf8",
		);
		assert.equal(onDisk.replace(/\r\n/g, "\n"), renderCodes());
	});
});
