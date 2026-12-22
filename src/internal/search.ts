/** Lowercase, strip diacritics: `"Réunion"` -> `"reunion"`. */
export const normalize = (value: string): string =>
	value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const WORD_SPLIT = /[\s\-_,.()/&]+/;

/**
 * Rank `items` against `query`.
 * `keys` lists the searchable strings of an item, most important first
 * (codes before names), so an exact code beats a name that merely contains it.
 */
export function rank<T>(
	items: readonly T[],
	query: string,
	keys: (item: T) => readonly (string | undefined)[],
	limit?: number,
): T[] {
	const q = normalize(query);
	if (!q) return [];

	const hits: { item: T; score: number; index: number }[] = [];
	items.forEach((item, index) => {
		let best = 0;
		keys(item).forEach((raw, position) => {
			if (!raw) return;
			const value = normalize(raw);
			const score =
				value === q
					? 100
					: value.startsWith(q)
						? 80
						: value
									.split(WORD_SPLIT)
									.some((word) => word.startsWith(q))
							? 60
							: value.includes(q)
								? 40
								: 0;
			if (score) best = Math.max(best, score - position);
		});
		if (best) hits.push({ item, score: best, index });
	});

	hits.sort((a, b) => b.score - a.score || a.index - b.index);
	const result = hits.map((hit) => hit.item);
	return limit === undefined ? result : result.slice(0, limit);
}
