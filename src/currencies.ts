import data from "../data/currencies.json";
import type { CurrencyCode, CurrencyNumeric } from "./codes";
import { rank } from "./internal/search";
import { lazy } from "./internal/util";
import type { Currency, SearchOptions } from "./type";

/** Every ISO 4217 code, including funds, metals and special codes (`type !== "fiat"`). */
export const currencies = data as readonly Currency[];

export const currencyCodes: readonly CurrencyCode[] =
	/* @__PURE__ */ currencies.map((c) => c.code);

// code and numeric never collide.
const index = /* @__PURE__ */ lazy(() => {
	const map = new Map<string, Currency>();
	for (const c of currencies) {
		map.set(c.code, c);
		map.set(c.numeric, c);
	}
	return map;
});

const codeSet = /* @__PURE__ */ lazy(() => new Set<string>(currencyCodes));

/** Narrow `unknown` to a valid ISO 4217 alphabetic code (uppercase). */
export function isCurrencyCode(value: unknown): value is CurrencyCode {
	return typeof value === "string" && codeSet().has(value);
}

/**
 * Look a currency up by alphabetic (`"INR"`) or numeric (`"356"`) code. Case-insensitive.
 * Known literals return `Currency`, any other string returns `Currency | undefined`.
 */
export function getCurrency(code: CurrencyCode | CurrencyNumeric): Currency;
export function getCurrency(
	code: string | null | undefined,
): Currency | undefined;
export function getCurrency(code: string | null | undefined) {
	return code ? index().get(code.toUpperCase()) : undefined;
}

/** Find currencies by code, name or symbol. Best match first. */
export function searchCurrencies(
	query: string,
	{ limit }: SearchOptions = {},
): Currency[] {
	return rank(
		currencies,
		query,
		(c) => [c.code, c.name, c.symbol, c.narrowSymbol, c.numeric],
		limit,
	);
}
