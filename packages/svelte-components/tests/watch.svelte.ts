// Runes in a test: records every value `read` gives, as a component's template would see it (call flushSync()
// after a change to let the effect run)
export function watch<T>(read: () => T): { seen: T[]; stop: () => void } {
	const seen: T[] = [];
	const stop = $effect.root(() => {
		$effect(() => {
			seen.push(read());
		});
	});
	return { seen, stop };
}
