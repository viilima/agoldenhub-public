import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { isSetupDone, veil, Walkthrough } from '../../src/setup/walkthrough.svelte.js';
import { steps } from '../fakes.js';

let ready = true;
/** the Back key as an app registers it: the newest handler first */
const backs: (() => boolean)[] = [];
const back = (): boolean => backs.at(-1)?.() ?? false;
const make = () =>
	new Walkthrough({
		steps: () => steps(() => ready),
		onBack: (handler) => {
			backs.push(handler);
			return () => {
				backs.splice(backs.indexOf(handler), 1);
			};
		}
	});

beforeEach(() => {
	localStorage.clear();
	ready = true;
	backs.length = 0;
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe('isSetupDone', () => {
	test('only once marked done', () => {
		expect(isSetupDone()).toBe(false);
		localStorage.setItem('ag-setup-done', '1');
		expect(isSetupDone()).toBe(true);
	});
	test('storage that cannot be read counts as done, so it never comes back forever', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked');
		});
		expect(isSetupDone()).toBe(true);
	});
});

test('veil hides and shows the page', () => {
	veil(true);
	expect(document.documentElement).toHaveClass('agsu-wait');
	veil(false);
	expect(document.documentElement).not.toHaveClass('agsu-wait');
});

test('the welcome screen, the app’s ready groups in order, then "All set"', () => {
	ready = false;
	const walk = make();
	walk.start();
	expect(walk.steps.map((s) => s.title)).toEqual(['One', 'Three']);
	expect(walk.count).toBe(4);
	walk.next();
	expect(walk.step?.title).toBe('One');
	walk.next();
	walk.next();
	expect(walk.isLast).toBe(true);
	walk.next();
	expect(walk.isOpen).toBe(false);
	expect(isSetupDone()).toBe(true);
});

test('the Back key: back a screen, leaving from the first; closed, it is not the setup’s any more', () => {
	const walk = make();
	walk.start();
	walk.next();
	expect(back()).toBe(true);
	expect(walk.index).toBe(0);
	expect(back()).toBe(true);
	expect(walk.isOpen).toBe(false);
	expect(back()).toBe(false);
});

test('without a Back key it still works', () => {
	const walk = new Walkthrough({ steps: () => steps(() => true) });
	walk.start();
	walk.close();
	expect(walk.isOpen).toBe(false);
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

test('afterClose runs once, when it closes', () => {
	const afterClose = vi.fn();
	const walk = make();
	walk.start({ afterClose });
	walk.close();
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

test('a new start begins at the welcome screen again', () => {
	const walk = make();
	walk.start();
	walk.next();
	walk.close();
	walk.start();
	expect(walk.index).toBe(0);
	walk.close();
});
