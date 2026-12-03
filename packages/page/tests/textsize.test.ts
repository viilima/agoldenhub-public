import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

const load = async () => (await import('../src/textsize.svelte.js')).textSize;
const zoomOnPage = (): string => document.documentElement.style.getPropertyValue('--text-zoom');

// the first import compiles the module and Svelte (seconds on a busy CI runner, past the first test's timeout):
// done once here, with real timers; each test then gets a fresh instance from the compiled code
beforeAll(async () => {
	await load();
}, 60_000);

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('start', () => {
	test('100% without a saved size; the saved one otherwise', async () => {
		expect((await load()).zoom).toBe(1);
		vi.resetModules();
		localStorage.setItem('agolden-textsize', '1.25');
		const textSize = await load();
		expect(textSize.zoom).toBe(1.25);
		expect(textSize.percent).toBe('125%');
	});

	test.each(['abc', '0', ''])('a saved %j that is no size gives 100%', async (saved) => {
		localStorage.setItem('agolden-textsize', saved);
		expect((await load()).zoom).toBe(1);
	});

	test('no toast before the first change', async () => {
		expect((await load()).toastVisible).toBeNull();
	});
});

describe('steps', () => {
	test('bigger and smaller walk the steps and stop at the ends', async () => {
		const textSize = await load();
		const seen: number[] = [];
		for (let i = 0; i < 6; i++) {
			textSize.bigger();
			seen.push(textSize.zoom);
		}
		expect(seen).toEqual([1.1, 1.25, 1.4, 1.6, 1.8, 1.8]);
		textSize.reset();
		const down: number[] = [];
		for (let i = 0; i < 5; i++) {
			textSize.smaller();
			down.push(textSize.zoom);
		}
		expect(down).toEqual([0.9, 0.85, 0.75, 0.75, 0.75]);
	});

	test('a size between steps moves from the nearest step', async () => {
		localStorage.setItem('agolden-textsize', '1.3');
		const textSize = await load();
		textSize.bigger();
		expect(textSize.zoom).toBe(1.4);
	});

	test('a change zooms the page, is saved and shows the toast for 1.2 s', async () => {
		const textSize = await load();
		textSize.bigger();
		expect(zoomOnPage()).toBe('1.1');
		expect(localStorage.getItem('agolden-textsize')).toBe('1.1');
		expect(textSize.toastVisible).toBe(true);
		vi.advanceTimersByTime(1200);
		expect(textSize.toastVisible).toBe(false);
	});

	test('reset goes back to 100%', async () => {
		localStorage.setItem('agolden-textsize', '1.6');
		const textSize = await load();
		textSize.reset();
		expect(textSize.zoom).toBe(1);
		expect(textSize.percent).toBe('100%');
	});
});

describe('keys', () => {
	test.each([
		['+', undefined, 1.1],
		['=', undefined, 1.1],
		['Unidentified', 'NumpadAdd', 1.1],
		['-', undefined, 0.9],
		['_', undefined, 0.9],
		['x', 'NumpadSubtract', 0.9],
		['0', undefined, 1],
		['Insert', 'Numpad0', 1]
	])('%s (%s) sets %d', async (key, code, zoom) => {
		const textSize = await load();
		expect(textSize.handleShortcut(key, code)).toBe(true);
		expect(textSize.zoom).toBe(zoom);
	});

	test('other keys are not text size keys and change nothing', async () => {
		const textSize = await load();
		expect(textSize.handleShortcut('a')).toBe(false);
		expect(textSize.handleShortcut('1', 'Digit1')).toBe(false);
		expect(textSize.zoom).toBe(1);
		expect(textSize.toastVisible).toBeNull();
	});
});

describe('listen', () => {
	const keydown = (init: KeyboardEventInit): KeyboardEvent => {
		const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
		document.body.dispatchEvent(event);
		return event;
	};
	// Svelte adds wheel listeners a microtask later (a Chrome workaround)
	const attached = async (): Promise<void> => {
		await Promise.resolve();
		await Promise.resolve();
	};
	const wheel = (init: WheelEventInit): WheelEvent => {
		const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
		document.body.dispatchEvent(event);
		return event;
	};

	test('Ctrl/Cmd + key changes the size and stops the browser’s own zoom', async () => {
		const textSize = await load();
		const stop = textSize.listen();
		expect(keydown({ key: '+', ctrlKey: true }).defaultPrevented).toBe(true);
		expect(textSize.zoom).toBe(1.1);
		keydown({ key: '-', metaKey: true });
		expect(textSize.zoom).toBe(1);
		stop();
	});

	test('without Ctrl, with Alt, or another key: left alone', async () => {
		const textSize = await load();
		const stop = textSize.listen();
		expect(keydown({ key: '+' }).defaultPrevented).toBe(false);
		expect(keydown({ key: '+', ctrlKey: true, altKey: true }).defaultPrevented).toBe(false);
		expect(keydown({ key: 's', ctrlKey: true }).defaultPrevented).toBe(false);
		expect(textSize.zoom).toBe(1);
		stop();
	});

	test('Ctrl + wheel: up bigger, down smaller, at most one step per 90 ms', async () => {
		vi.setSystemTime(1_000_000);
		const textSize = await load();
		const stop = textSize.listen();
		await attached();
		expect(wheel({ deltaY: -100, ctrlKey: true }).defaultPrevented).toBe(true);
		expect(textSize.zoom).toBe(1.1);
		wheel({ deltaY: -100, ctrlKey: true });
		expect(textSize.zoom).toBe(1.1);
		vi.advanceTimersByTime(90);
		wheel({ deltaY: 100, ctrlKey: true });
		expect(textSize.zoom).toBe(1);
		expect(wheel({ deltaY: 100 }).defaultPrevented).toBe(false);
		stop();
	});

	// BUG (src/lib/state/textsize.svelte.ts:78): `deltaY < 0` bigger, else smaller, so Ctrl + a sideways scroll
	// (deltaY 0, e.g. a touchpad swipe with Ctrl held) makes the text smaller
	test.fails('Ctrl + a sideways scroll (deltaY 0) leaves the size alone', async () => {
		vi.setSystemTime(2_000_000);
		const textSize = await load();
		const stop = textSize.listen();
		await attached();
		wheel({ deltaX: 50, deltaY: 0, ctrlKey: true });
		stop();
		expect(textSize.zoom).toBe(1);
	});

	test('the returned function stops listening', async () => {
		const textSize = await load();
		const stop = textSize.listen();
		await attached();
		stop();
		keydown({ key: '+', ctrlKey: true });
		vi.advanceTimersByTime(1000);
		wheel({ deltaY: -1, ctrlKey: true });
		expect(textSize.zoom).toBe(1);
	});
});

test('start: the saved size goes on the page and the desktop host can drive it', async () => {
	localStorage.setItem('agolden-textsize', '1.25');
	const textSize = await load();
	const stop = textSize.start();
	expect(document.documentElement.style.getPropertyValue('--text-zoom')).toBe('1.25');
	window.agTextSize?.bigger();
	expect(textSize.zoom).toBe(1.4);
	expect(window.agTextSize?.key('0')).toBe(true);
	expect(textSize.zoom).toBe(1);
	stop();
	delete window.agTextSize;
});
