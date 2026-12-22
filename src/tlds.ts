import data from "../data/tlds.json";
import type { TldCode } from "./codes";
import { rank } from "./internal/search";
import { lazy } from "./internal/util";
import type { SearchOptions, Tld } from "./type";

/** Every country-code TLD in the IANA root zone that maps to an ISO 3166-1 country, sorted by `code`. */
export const tlds = data as readonly Tld[];

/** DNS forms: `"in"`, `"uk"`, `"xn--h2brj9c"`. */
export const tldCodes: readonly TldCode[] = /* @__PURE__ */ tlds.map(
	(t) => t.code,
);

// Lookup by DNS form (`in`, `xn--h2brj9c`) and by Unicode form (`भारत`).
const index = /* @__PURE__ */ lazy(() => {
	const map = new Map<string, Tld>();
	for (const t of tlds) {
		map.set(t.code, t);
		map.set(t.domain.slice(1), t);
	}
	return map;
});

const codeSet = /* @__PURE__ */ lazy(() => new Set<string>(tldCodes));

// Leading dot, surrounding spaces and the invisible bidi marks RTL domains often carry.
const label = (value: string) =>
	value
		.replace(/[\u200e\u200f\u202a-\u202e]/g, "")
		.trim()
		.replace(/^\./, "")
		.toLowerCase();

/** Narrow `unknown` to a TLD's DNS form: `"in"`, not `".in"` and not `".IN"`. */
export function isTldCode(value: unknown): value is TldCode {
	return typeof value === "string" && codeSet().has(value);
}

/**
 * Look a ccTLD up. Accepts `"in"`, `".in"`, `".IN"`, `".भारत"` or `"xn--h2brj9c"`.
 * Known literals return `Tld`, any other string returns `Tld | undefined`.
 */
export function getTld(code: TldCode | `.${TldCode}`): Tld;
export function getTld(code: string | null | undefined): Tld | undefined;
export function getTld(code: string | null | undefined) {
	return code ? index().get(label(code)) : undefined;
}

/** Find TLDs by code or domain. `"in"`, `".in"` and `"भारत"` all work. */
export function searchTlds(
	query: string,
	{ limit }: SearchOptions = {},
): Tld[] {
	return rank(
		tlds,
		label(query),
		(t) => [t.code, t.domain.slice(1), t.country],
		limit,
	);
}

/**
 * The ccTLD of a hostname, URL or email address.
 * `parseTld("https://shop.example.co.in/cart")` -> `.in`, `parseTld("me@mail.भारत")` -> `.भारत`.
 * `undefined` for generic TLDs (`.com`), IP addresses and a bare name with no dot (use `getTld` for that) and anything else that is not a ccTLD.
 */
export function parseTld(input: string): Tld | undefined {
	const host = input
		.trim()
		.replace(/^[a-z][a-z\d+.-]*:\/\//i, "") // scheme
		.split(/[/?#]/, 1)[0] // path, query, hash
		.replace(/^.*@/, "") // user:pass@ or an email's local part
		.replace(/:\d*$/, "") // port
		.replace(/\.$/, ""); // root dot of a fully-qualified name
	const dot = host.lastIndexOf(".");
	return dot < 0 ? undefined : getTld(host.slice(dot + 1));
}
