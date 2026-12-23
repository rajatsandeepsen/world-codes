import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { rolldown } from "rolldown";

const src = fileURLToPath(new URL("../src/index.ts", import.meta.url)).replace(
	/\\/g,
	"/",
);

/** Bundle a one-line consumer of the package the way an app bundler would. */
async function bundle(code: string) {
	const build = await rolldown({
		input: "entry",
		logLevel: "silent",
		plugins: [
			{
				name: "entry",
				resolveId: (id) => (id === "entry" ? "\0entry" : null),
				load: (id) => (id === "\0entry" ? code : null),
			},
		],
	});
	const { output } = await build.generate({ format: "esm", minify: true });
	return output[0].code;
}

// A string that only appears in one dataset.
const has = {
	countries: (js: string) => js.includes("Antarctica"),
	currencies: (js: string) =>
		js.includes("Zimbabwe Gold") || js.includes("Gold"),
	languages: (js: string) => js.includes("Bhojpuri"),
	phones: (js: string) => js.includes("North America (NANP)"),
	tlds: (js: string) => js.includes("xn--h2brj9c"),
};

describe("tree shaking", () => {
	it("a util pulls in no data at all", async () => {
		const js = await bundle(
			`import { isE164 } from "${src}"; console.log(isE164("+1"))`,
		);
		assert.ok(js.length < 1000, `${js.length} bytes`);
		for (const [name, test] of Object.entries(has))
			assert.ok(!test(js), name);
	});

	it("getCountry loads countries only", async () => {
		const js = await bundle(
			`import { getCountry } from "${src}"; console.log(getCountry("IN"))`,
		);
		assert.ok(has.countries(js));
		assert.ok(
			!has.currencies(js) &&
				!has.languages(js) &&
				!has.phones(js) &&
				!has.tlds(js),
		);
	});

	it("getCurrency loads currencies only", async () => {
		const js = await bundle(
			`import { getCurrency } from "${src}"; console.log(getCurrency("INR"))`,
		);
		assert.ok(has.currencies(js));
		assert.ok(
			!has.countries(js) &&
				!has.languages(js) &&
				!has.phones(js) &&
				!has.tlds(js),
		);
	});

	it("getLanguage loads languages only", async () => {
		const js = await bundle(
			`import { getLanguage } from "${src}"; console.log(getLanguage("hi"))`,
		);
		assert.ok(has.languages(js));
		assert.ok(
			!has.countries(js) &&
				!has.currencies(js) &&
				!has.phones(js) &&
				!has.tlds(js),
		);
	});

	it("getPhone loads phones only", async () => {
		const js = await bundle(
			`import { getPhone } from "${src}"; console.log(getPhone("91"))`,
		);
		assert.ok(has.phones(js));
		assert.ok(
			!has.countries(js) &&
				!has.currencies(js) &&
				!has.languages(js) &&
				!has.tlds(js),
		);
	});

	it("getLocale loads countries and languages, never the rest", async () => {
		const js = await bundle(
			`import { getLocale } from "${src}"; console.log(getLocale("ml-IN"))`,
		);
		assert.ok(has.countries(js) && has.languages(js));
		assert.ok(!has.currencies(js) && !has.phones(js) && !has.tlds(js));
	});

	it("getTld loads tlds only", async () => {
		const js = await bundle(
			`import { getTld } from "${src}"; console.log(getTld(".in"))`,
		);
		assert.ok(has.tlds(js));
		assert.ok(
			!has.countries(js) &&
				!has.currencies(js) &&
				!has.languages(js) &&
				!has.phones(js),
		);
	});

	it("isPossiblePhone loads countries + phones only", async () => {
		const js = await bundle(
			`import { isPossiblePhone } from "${src}"; console.log(isPossiblePhone("+919876543210"))`,
		);
		assert.ok(has.countries(js) && has.phones(js));
		assert.ok(!has.currencies(js) && !has.languages(js) && !has.tlds(js));
	});

	it("unused search / relations code is dropped", async () => {
		const js = await bundle(
			`import { searchCountries } from "${src}"; console.log(searchCountries("in"))`,
		);
		assert.ok(has.countries(js));
		assert.ok(
			!has.currencies(js) &&
				!has.languages(js) &&
				!has.phones(js) &&
				!has.tlds(js),
		);
	});
});
