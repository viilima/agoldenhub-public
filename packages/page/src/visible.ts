// Work that only matters while someone can see the page: a regular tick that rests while the page is hidden, and a
// call each time it shows again. Not for what must go on hidden (an alarm ringing, a sound playing).

/** how whileVisible() runs */
export interface WhileVisibleOptions {
	/** also run `fn` right away each time the page shows again (it may have missed ticks) */
	onShow?: boolean;
}

/**
 * Runs `fn` every `ms` while the page is visible: the interval stops while it is hidden and starts again when it
 * shows. Returns what stops it for good.
 */
export function whileVisible(
	ms: number,
	fn: () => void,
	{ onShow = false }: WhileVisibleOptions = {}
): () => void {
	let timer: ReturnType<typeof setInterval> | undefined;
	const start = (): void => {
		// a tick that comes in hidden (no visibilitychange yet) is skipped
		timer ??= setInterval(() => {
			if (!document.hidden) fn();
		}, ms);
	};
	const pause = (): void => {
		clearInterval(timer);
		timer = undefined;
	};
	const follow = (): void => {
		if (document.hidden) pause();
		else if (timer === undefined) {
			if (onShow) fn();
			start();
		}
	};
	if (!document.hidden) start();
	document.addEventListener('visibilitychange', follow);
	return () => {
		pause();
		document.removeEventListener('visibilitychange', follow);
	};
}

/** Runs `fn` each time the page shows again (hidden → visible). Returns what stops it. */
export function onShown(fn: () => void): () => void {
	const follow = (): void => {
		if (!document.hidden) fn();
	};
	document.addEventListener('visibilitychange', follow);
	return () => {
		document.removeEventListener('visibilitychange', follow);
	};
}
