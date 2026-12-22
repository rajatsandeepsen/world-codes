import { defineConfig } from "tsdown";

export default defineConfig([
	{
		// One entry per module so `world-codes/currencies` never pulls in countries.json.
		entry: [
			"src/index.ts",
			"src/countries.ts",
			"src/currencies.ts",
			"src/languages.ts",
			"src/locales.ts",
			"src/phones.ts",
			"src/relations.ts",
			"src/search.ts",
			"src/tlds.ts",
			"src/utils.ts",
			"src/type.ts",
		],
		format: ["cjs", "esm"],
		treeshake: true,
		dts: {
			sourcemap: false,
		},
	},
]);
