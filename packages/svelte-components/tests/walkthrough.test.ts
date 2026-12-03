import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Walkthrough } from '../src/walkthrough.svelte.js';
import { STEPS, answer } from './setup-steps.svelte.js';

const KEY = 'test-setup-done';

/** a Back key like an app's: the newest handler is asked first */
function backKey() {
	const handlers: (() => boolean)[] = [];
	return {
		onBack: (handler: () => boolean): (() => void) => {
			handlers.push(handler);
			return () => {
				handlers.splice(handlers.indexOf(handler), 1);
			};
		},
		press: (): boolean => handlers.at(-1)?.() ?? false
	};
}

const make = (back = backKey()) =>
	new Walkthrough({ doneKey: KEY, steps: STEPS, onBack: back.onBack });

beforeEach(() => {
	localStorage.clear();
	answer.came = true;
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe('Walkthrough', () => {
	test('start: welcome screen, then each ready group, then "All set"', () => {
		const walk = make();
		expect(walk.start()).toBe(true);
		expect(walk.isOpen).toBe(true);
		expect(walk.count).toBe(5);
		expect(walk.isFirst).toBe(true);
		expect(walk.step).toBeUndefined();
		const titles: (string | undefined)[] = [];
		for (let i = 1; i < walk.count; i++) {
			walk.next();
			titles.push(walk.step?.title);
		}
		expect(titles).toEqual(['General', 'Claude', 'Display', undefined]);
		expect(walk.isLast).toBe(true);
		walk.close();
	});

	test('a group that is not ready yet is left out', () => {
		answer.came = false;
		const walk = make();
		walk.start();
		expect(walk.steps.map((step) => step.title)).toEqual(['Claude', 'Display']);
		expect(walk.count).toBe(4);
		walk.close();
	});

	test('back stops at the welcome screen', () => {
		const walk = make();
		walk.start();
		walk.back();
		expect(walk.index).toBe(0);
		walk.next();
		walk.next();
		walk.back();
		expect(walk.index).toBe(1);
		walk.close();
	});

	test('next on the last screen closes it, marks it done and calls afterClose once', () => {
		const afterClose = vi.fn();
		const walk = make();
		walk.start({ afterClose });
		while (!walk.isLast) walk.next();
		walk.next();
		expect(walk.isOpen).toBe(false);
		expect(localStorage.getItem(KEY)).toBe('1');
		expect(afterClose).toHaveBeenCalledOnce();
		walk.close();
		expect(afterClose).toHaveBeenCalledOnce();
	});

	test('starting while open changes nothing', () => {
		const walk = make();
		walk.start();
		walk.next();
		expect(walk.start()).toBe(true);
		expect(walk.index).toBe(1);
		walk.close();
	});

	test('Back key: the previous screen, and on the first one it leaves the setup', () => {
		const back = backKey();
		const walk = make(back);
		walk.start();
		walk.next();
		walk.next();
		expect(back.press()).toBe(true);
		expect(walk.index).toBe(1);
		expect(back.press()).toBe(true);
		expect(walk.index).toBe(0);
		expect(back.press()).toBe(true);
		expect(walk.isOpen).toBe(false);
		// closed: the Back key is no longer its own
		expect(back.press()).toBe(false);
	});

	test('without a Back key it works the same', () => {
		const walk = new Walkthrough({ doneKey: KEY, steps: STEPS });
		walk.start();
		walk.next();
		walk.close();
		expect(walk.isOpen).toBe(false);
	});

	test('a new start begins at the welcome screen again', () => {
		const walk = make();
		walk.start();
		walk.next();
		walk.close();
		walk.start();
		expect(walk.index).toBe(0);
		walk.close();
	});
});

describe('canOpen', () => {
	test('once every step is ready, or once it is known some never will be', () => {
		let noAnswer = false;
		const walk = new Walkthrough({ doneKey: KEY, steps: STEPS, noAnswer: () => noAnswer });
		answer.came = false;
		expect(walk.canOpen).toBe(false);
		noAnswer = true;
		expect(walk.canOpen).toBe(true);
		noAnswer = false;
		answer.came = true;
		expect(walk.canOpen).toBe(true);
	});
});

test('steps given as a function are read at each start, not when it is made', () => {
	let steps: typeof STEPS = [];
	const walk = new Walkthrough({ doneKey: KEY, steps: () => steps });
	steps = STEPS;
	walk.start();
	expect(walk.count).toBe(STEPS.length + 2);
});
