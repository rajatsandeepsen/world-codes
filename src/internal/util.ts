/**
 * Memoize a thunk. Indexes are built on first use, never at import time,
 * so importing a module stays side-effect free (tree-shaking friendly).
 */
export function lazy<T>(build: () => T): () => T {
	let value: T;
	let built = false;
	return () => {
		if (!built) {
			value = build();
			built = true;
		}
		return value;
	};
}

export function groupBy<T, K>(
	items: readonly T[],
	keysOf: (item: T) => readonly K[],
): Map<K, T[]> {
	const map = new Map<K, T[]>();
	for (const item of items) {
		for (const key of keysOf(item)) {
			const list = map.get(key);
			if (list) list.push(item);
			else map.set(key, [item]);
		}
	}
	return map;
}
