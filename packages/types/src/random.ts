// Randomness from the system's secure generator (Web Crypto: the page, Electron and Node all have it).

/** A number in [0, 1), like Math.random() but from crypto.getRandomValues. Logic that draws takes a
 * `random: () => number` argument so tests can pass their own; this is what it gets outside tests. */
export function cryptoRandom(): number {
	const value = new Uint32Array(1);
	crypto.getRandomValues(value);
	return (value[0] ?? 0) / 4294967296;
}
