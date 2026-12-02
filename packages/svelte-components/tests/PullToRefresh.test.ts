import { render } from '@testing-library/svelte';
import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import PullToRefresh from '../src/PullToRefresh.svelte';

// jsdom has no TouchList: an event carrying a stand-in with the two members the component reads
async function send(type: string, ...ys: number[]) {
	await sendFrom(window, type, ...ys);
}

/** the same, starting at `target` and bubbling up to the window */
async function sendFrom(target: EventTarget, type: string, ...ys: number[]) {
	const event = new Event(type, { bubbles: true });
	Object.defineProperty(event, 'touches', {
		value: {
			length: ys.length,
			item: (index: number) => (index < ys.length ? { clientY: ys[index] } : null)
		}
	});
	target.dispatchEvent(event);
	await tick();
}

async function pull(distance: number) {
	await send('touchstart', 0);
	await send('touchmove', distance);
	await send('touchend');
}

/** how far the pill is pulled down (px), from its transform; null: never moved */
function offsetOf(pill: HTMLElement): number | null {
	if (!pill.style.transform) return null;
	// jsdom shortens "translate(-50%, 0px)" to "translate(-50%)"
	const match = /^translate\(-50%(?:, ([\d.]+)px)?\)$/.exec(pill.style.transform);
	if (!match) throw new Error(`unexpected transform ${pill.style.transform}`);
	return Number(match[1] ?? 0);
}

const resolved = () => vi.fn(() => Promise.resolve());

/** onrefresh that stays pending until `finish()` */
function pending() {
	let finish = (): void => {};
	const onrefresh = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
	return {
		onrefresh,
		finish: () => {
			finish();
		}
	};
}

function show(
	props: Partial<{ threshold: number; busyText: string; ignore: string }> & {
		onrefresh: () => Promise<unknown>;
	}
) {
	const { container, unmount } = render(PullToRefresh, { props });
	const pill = container.querySelector<HTMLElement>('.pill');
	if (!pill) throw new Error('no pill');
	return { pill, unmount };
}

beforeEach(() => {
	vi.stubGlobal('scrollY', 0);
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe('PullToRefresh', () => {
	test('the pill is hidden from assistive tech and unmoved before any pull', () => {
		const { pill } = show({ onrefresh: resolved() });
		expect(pill).toHaveAttribute('aria-hidden', 'true');
		expect(offsetOf(pill)).toBeNull();
		expect(pill).toHaveTextContent('Pull to refresh');
	});

	test('the pill follows the finger at about half speed, up to 110px', async () => {
		const { pill } = show({ onrefresh: resolved() });
		await send('touchstart', 0);
		await send('touchmove', 100);
		expect(offsetOf(pill)).toBe(55);
		await send('touchmove', 1000);
		expect(offsetOf(pill)).toBe(110);
	});

	test('a pull past the threshold runs onrefresh and shows the busy text', async () => {
		const { onrefresh, finish } = pending();
		const { pill } = show({ onrefresh, busyText: 'Busy' });
		await pull(120);
		expect(onrefresh).toHaveBeenCalledOnce();
		expect(pill).toHaveTextContent('Busy');
		expect(offsetOf(pill)).toBe(60);
		finish();
	});

	test('a short pull does nothing and puts the pill back', async () => {
		const onrefresh = resolved();
		const { pill } = show({ onrefresh });
		await pull(50);
		expect(onrefresh).not.toHaveBeenCalled();
		expect(offsetOf(pill)).toBe(0);
	});

	test.each([
		[80, false],
		[81, true]
	])('threshold boundary: a %dpx pull refreshes: %s', async (distance, refreshes) => {
		const onrefresh = resolved();
		show({ onrefresh });
		await pull(distance);
		expect(onrefresh).toHaveBeenCalledTimes(refreshes ? 1 : 0);
	});

	test('says "release" once past the threshold, "pull" again when back under it', async () => {
		const { container } = render(PullToRefresh, {
			props: { onrefresh: resolved(), pullText: 'Keep going', releaseText: 'Let go', threshold: 40 }
		});
		const pill = container.querySelector('.pill');
		await send('touchstart', 0);
		await send('touchmove', 20);
		expect(pill).toHaveTextContent('Keep going');
		await send('touchmove', 60);
		expect(pill).toHaveTextContent('Let go');
		await send('touchmove', 30);
		expect(pill).toHaveTextContent('Keep going');
	});

	test('pulling past the threshold and back before letting go does not refresh', async () => {
		const onrefresh = resolved();
		show({ onrefresh });
		await send('touchstart', 0);
		await send('touchmove', 150);
		await send('touchmove', 10);
		await send('touchend');
		expect(onrefresh).not.toHaveBeenCalled();
	});

	test('a push upwards does nothing', async () => {
		const onrefresh = resolved();
		const { pill } = show({ onrefresh });
		await send('touchstart', 300);
		await send('touchmove', 0);
		expect(offsetOf(pill)).toBe(0);
		await send('touchend');
		expect(onrefresh).not.toHaveBeenCalled();
	});

	test('no pull when the page is scrolled down', async () => {
		vi.stubGlobal('scrollY', 200);
		const onrefresh = resolved();
		show({ onrefresh });
		await pull(200);
		expect(onrefresh).not.toHaveBeenCalled();
	});

	test('a two-finger touch (pinch) is no pull', async () => {
		const onrefresh = resolved();
		show({ onrefresh });
		await send('touchstart', 0, 50);
		await send('touchmove', 200);
		await send('touchend');
		expect(onrefresh).not.toHaveBeenCalled();
	});

	test('a move or a release without a start does nothing', async () => {
		const onrefresh = resolved();
		const { pill } = show({ onrefresh });
		await send('touchmove', 200);
		await send('touchend');
		expect(onrefresh).not.toHaveBeenCalled();
		expect(offsetOf(pill)).toBeNull();
	});

	test('a cancelled short pull puts the pill back', async () => {
		const onrefresh = resolved();
		const { pill } = show({ onrefresh });
		await send('touchstart', 0);
		await send('touchmove', 40);
		await send('touchcancel');
		expect(offsetOf(pill)).toBe(0);
		expect(onrefresh).not.toHaveBeenCalled();
	});

	test('while refreshing, another pull is ignored', async () => {
		const { onrefresh, finish } = pending();
		show({ onrefresh });
		await pull(150);
		await pull(150);
		expect(onrefresh).toHaveBeenCalledOnce();
		finish();
	});

	test('400ms after onrefresh settles the pill goes back and a new pull works', async () => {
		vi.useFakeTimers();
		const { onrefresh, finish } = pending();
		const { pill } = show({ onrefresh, busyText: 'Busy' });
		await pull(150);
		finish();
		await vi.advanceTimersByTimeAsync(399);
		expect(pill).toHaveTextContent('Busy');
		await vi.advanceTimersByTimeAsync(1);
		expect(pill).toHaveTextContent('Pull to refresh');
		expect(offsetOf(pill)).toBe(0);
		await pull(150);
		expect(onrefresh).toHaveBeenCalledTimes(2);
	});

	test('a failing onrefresh is swallowed and the pill still goes back', async () => {
		vi.useFakeTimers();
		const onrefresh = vi.fn(() => Promise.reject(new Error('offline')));
		const { pill } = show({ onrefresh });
		await pull(150);
		await vi.advanceTimersByTimeAsync(400);
		expect(onrefresh).toHaveBeenCalledOnce();
		expect(pill).toHaveTextContent('Pull to refresh');
	});

	test.each([
		['input', false],
		['div', true]
	])('with ignore="input": a pull that starts on a <%s> refreshes: %s', async (tag, refreshes) => {
		const onrefresh = resolved();
		show({ onrefresh, ignore: 'input' });
		const start = document.body.appendChild(document.createElement(tag));
		await sendFrom(start, 'touchstart', 0);
		await send('touchmove', 200);
		await send('touchend');
		start.remove();
		expect(onrefresh).toHaveBeenCalledTimes(refreshes ? 1 : 0);
	});

	test('stops listening once removed', async () => {
		const onrefresh = resolved();
		const { unmount } = show({ onrefresh });
		unmount();
		await pull(200);
		expect(onrefresh).not.toHaveBeenCalled();
	});
});
