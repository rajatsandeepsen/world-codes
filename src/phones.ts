import data from "../data/phones.json";
import type { PhoneCode } from "./codes";
import { rank } from "./internal/search";
import { lazy } from "./internal/util";
import type { Phone, PhoneMatch, SearchOptions } from "./type";
import { normalizeE164 } from "./utils";

/** Every E.164 country calling code, sorted numerically. */
export const phones = data as readonly Phone[];

/** Digits only: `"1"`, `"91"`, `"971"`. */
export const phoneCodes: readonly PhoneCode[] = /* @__PURE__ */ phones.map(
	(p) => p.code,
);

const index = /* @__PURE__ */ lazy(
	() => new Map<string, Phone>(phones.map((p) => [p.code, p])),
);

/** Narrow `unknown` to a known calling code, digits only (`"91"`, not `"+91"`). */
export function isPhoneCode(value: unknown): value is PhoneCode {
	return typeof value === "string" && index().has(value);
}

/**
 * Look a calling code up. Accepts `"91"`, `"+91"` or `91`.
 * Known literals return `Phone`, any other input returns `Phone | undefined`.
 */
export function getPhone(code: PhoneCode | `+${PhoneCode}`): Phone;
export function getPhone(
	code: string | number | null | undefined,
): Phone | undefined;
export function getPhone(code: string | number | null | undefined) {
	if (code === null || code === undefined) return undefined;
	return index().get(String(code).trim().replace(/^\+/, ""));
}

/** Find calling codes by number or zone name. `"91"`, `"+44"` and `"india"` all work. */
export function searchPhones(
	query: string,
	{ limit }: SearchOptions = {},
): Phone[] {
	return rank(
		phones,
		query.replace(/^\s*\+/, ""),
		(p) => [p.code, p.name, p.main],
		limit,
	);
}

/**
 * Split a full international number into calling code + the rest.
 * Calling codes are prefix-free, so the match is unambiguous.
 * Accepts formatting (`"+91 98765-43210"`, `"0091..."`).
 */
export function parsePhone(number: string): PhoneMatch | undefined {
	const e164 = normalizeE164(number);
	if (!e164) return undefined;
	const digits = e164.slice(1);
	for (let length = 1; length <= 3; length++) {
		const phone = index().get(digits.slice(0, length));
		if (phone) return { phone, national: digits.slice(length) };
	}
	return undefined;
}
