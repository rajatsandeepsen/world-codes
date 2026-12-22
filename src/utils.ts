import type { ParsedLocale } from "./type";

// Pure helpers. No data is imported here, so using them never pulls in a JSON file.

// ------------------------------------------------------------------ regex

/** ISO 3166-1 alpha-2 shape: `IN` */
export const alpha2Regex = /^[A-Z]{2}$/;
/** ISO 3166-1 alpha-3 shape: `IND` */
export const alpha3Regex = /^[A-Z]{3}$/;
/** ISO 3166-1 numeric shape: `356` */
export const countryNumericRegex = /^\d{3}$/;
/** ISO 4217 shape: `INR` */
export const currencyCodeRegex = /^[A-Z]{3}$/;
/** E.164 number: `+` then 2 to 15 digits, no leading zero */
export const e164Regex = /^\+[1-9]\d{1,14}$/;
/** E.164 country calling code, `+` optional: `91`, `+1` */
export const callingCodeRegex = /^\+?[1-9]\d{0,2}$/;
/** A flag emoji: two regional indicator symbols */
export const flagEmojiRegex = /^[\u{1F1E6}-\u{1F1FF}]{2}$/u;
/** Well-formed BCP 47 tag (RFC 5646): `en`, `en-US`, `zh-Hant-TW`, `de-CH-1996`, `x-private` */
export const bcp47Regex =
	/^(?:(?:[a-z]{2,3}(?:-[a-z]{3}){0,3}|[a-z]{4}|[a-z]{5,8})(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?(?:-(?:[a-z0-9]{5,8}|\d[a-z0-9]{3}))*(?:-[0-9a-wy-z](?:-[a-z0-9]{2,8})+)*(?:-x(?:-[a-z0-9]{1,8})+)?|x(?:-[a-z0-9]{1,8})+)$/i;

export const isE164 = (value: unknown): value is string =>
	typeof value === "string" && e164Regex.test(value);

export const isBcp47 = (value: unknown): value is string =>
	typeof value === "string" && bcp47Regex.test(value);

export const isFlagEmoji = (value: unknown): value is string =>
	typeof value === "string" && flagEmojiRegex.test(value);

// ------------------------------------------------------------------ phone

/**
 * Clean up a human-typed international number into strict E.164.
 * `"+91 98765-43210"` and `"0091 (98765) 43210"` both become `"+919876543210"`.
 * Returns `undefined` when there is no international prefix or the result is not valid E.164.
 */
export function normalizeE164(input: string): string | undefined {
	const trimmed = input.trim();
	const prefixed = trimmed.startsWith("00")
		? `+${trimmed.slice(2)}`
		: trimmed;
	if (!prefixed.startsWith("+")) return undefined;
	const cleaned = `+${prefixed.replace(/\D/g, "")}`;
	return e164Regex.test(cleaned) ? cleaned : undefined;
}

// ------------------------------------------------------------------- flag

const REGIONAL_INDICATOR_A = 0x1f1e6;

/** `"IN"` -> `"🇮🇳"`. Case-insensitive. `undefined` for anything that is not two letters. */
export function countryToFlag(code: string): string | undefined {
	const upper = code.toUpperCase();
	if (!alpha2Regex.test(upper)) return undefined;
	return String.fromCodePoint(
		...Array.from(
			upper,
			(c) => REGIONAL_INDICATOR_A + c.charCodeAt(0) - 65,
		),
	);
}

/** `"🇮🇳"` -> `"IN"`. `undefined` when the input is not a flag emoji. */
export function flagToCountry(flag: string): string | undefined {
	if (!flagEmojiRegex.test(flag)) return undefined;
	return Array.from(flag, (c) =>
		String.fromCharCode(
			65 + (c.codePointAt(0) as number) - REGIONAL_INDICATOR_A,
		),
	).join("");
}

// ----------------------------------------------------------------- locale

const title = (s: string) => s[0].toUpperCase() + s.slice(1).toLowerCase();

/**
 * Split a BCP 47 tag into language / script / region with canonical casing.
 * `"zh_hant_tw"` -> `{ language: "zh", script: "Hant", region: "TW" }`.
 * Accepts `_` as well as `-`. `undefined` when the tag is not well-formed.
 */
export function parseLocale(tag: string): ParsedLocale | undefined {
	const normalized = tag.trim().replace(/_/g, "-");
	if (!bcp47Regex.test(normalized) || /^x-/i.test(normalized))
		return undefined;
	const [language, ...rest] = normalized.split("-");
	const result: ParsedLocale = { language: language.toLowerCase() };
	for (const part of rest) {
		if (/^[a-z]{4}$/i.test(part) && !result.script && !result.region) {
			result.script = title(part);
		} else if (/^(?:[a-z]{2}|\d{3})$/i.test(part) && !result.region) {
			result.region = part.toUpperCase();
		} else if (
			/^[a-z]{3}$/i.test(part) &&
			!result.script &&
			!result.region
		) {
			// extlang: keep the primary language only
		} else break;
	}
	return result;
}

/**
 * Join a language and a country into a BCP 47 tag. `("hi", "IN")` -> `"hi-IN"`.
 * `("zh-Hant", "TW")` -> `"zh-Hant-TW"`.
 */
export function toLocale(language: string, country?: string): string {
	const base = language.replace(/_/g, "-");
	return country ? `${base}-${country.toUpperCase()}` : base;
}
