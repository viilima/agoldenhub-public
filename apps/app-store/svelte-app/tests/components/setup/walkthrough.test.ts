import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { installHostApi } from '#lib/host.js';
import { hub } from '#lib/state/index.js';
import { isSetupDone, veil, Walkthrough } from '#lib/components/setup/walkthrough.svelte.js';

beforeAll(() => {
	vi.stubGlobal('scrollTo', vi.fn());
	installHostApi(); // window.agBack
});
beforeEach(() => {
	localStorage.clear();
	hub.hasList = true;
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

	test('storage that cannot be read counts as done, so the setup never comes back forever', () => {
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

describe('Walkthrough', () => {
	test('start: welcome screen, then each ready group, then "All set"', () => {
		const walk = new Walkthrough();
		expect(walk.start()).toBe(true);
		expect(walk.isOpen).toBe(true);
		expect(walk.count).toBe(6);
		expect(walk.isFirst).toBe(true);
		expect(walk.step).toBeUndefined();
		const titles: (string | undefined)[] = [];
		for (let i = 1; i < walk.count; i++) {
			walk.next();
			titles.push(walk.step?.title);
		}
		expect(titles).toEqual(['General', 'Claude', 'Display', 'Updates', undefined]);
		expect(walk.isLast).toBe(true);
		walk.close();
	});

	test('a group that is not ready yet is left out', () => {
		hub.hasList = false;
		const walk = new Walkthrough();
		walk.start();
		expect(walk.steps.map((step) => step.title)).toEqual(['Claude', 'Display', 'Updates']);
		expect(walk.count).toBe(5);
		walk.close();
	});

	test('back stops at the welcome screen', () => {
		const walk = new Walkthrough();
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
		const walk = new Walkthrough();
		walk.start({ afterClose });
		while (!walk.isLast) walk.next();
		walk.next();
		expect(walk.isOpen).toBe(false);
		expect(isSetupDone()).toBe(true);
		expect(afterClose).toHaveBeenCalledOnce();
		walk.close();
		expect(afterClose).toHaveBeenCalledOnce();
	});

	test('starting while open changes nothing', () => {
		const walk = new Walkthrough();
		walk.start();
		walk.next();
		expect(walk.start()).toBe(true);
		expect(walk.index).toBe(1);
		walk.close();
	});

	test('Back key: the previous screen, and on the first one it leaves the setup', () => {
		const walk = new Walkthrough();
		walk.start();
		walk.next();
		walk.next();
		expect(window.agBack?.()).toBe(true);
		expect(walk.index).toBe(1);
		expect(window.agBack?.()).toBe(true);
		expect(walk.index).toBe(0);
		expect(window.agBack?.()).toBe(true);
		expect(walk.isOpen).toBe(false);
		// closed: the Back key is no longer its own
		expect(window.agBack?.()).toBe(false);
	});

	test('a new start begins at the welcome screen again', () => {
		const walk = new Walkthrough();
		walk.start();
		walk.next();
		walk.close();
		walk.start();
		expect(walk.index).toBe(0);
		walk.close();
	});
});
