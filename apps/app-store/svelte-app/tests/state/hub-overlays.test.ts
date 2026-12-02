import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
	checkButton,
	checkScreen,
	overlays,
	toast,
	toastState
} from '#lib/state/hub-overlays.svelte.js';
import { app } from '../fixtures.js';

beforeEach(() => {
	vi.useFakeTimers();
	checkScreen.hide();
	toastState.close();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('toast', () => {
	test('shows the message for 3.5 s by default', () => {
		toast('Saved');
		expect(toastState).toMatchObject({ message: 'Saved', shown: true, closable: false });
		vi.advanceTimersByTime(3499);
		expect(toastState.shown).toBe(true);
		vi.advanceTimersByTime(1);
		expect(toastState.shown).toBe(false);
		expect(toastState.message).toBe('Saved');
	});

	test('its own time, and closable', () => {
		toast('Read me', 10000, true);
		expect(toastState.closable).toBe(true);
		vi.advanceTimersByTime(9999);
		expect(toastState.shown).toBe(true);
		vi.advanceTimersByTime(1);
		expect(toastState.shown).toBe(false);
	});

	test('a new toast replaces the old one and its timer', () => {
		toast('first', 1000, true);
		vi.advanceTimersByTime(900);
		toast('second', 1000);
		expect(toastState.message).toBe('second');
		expect(toastState.closable).toBe(false);
		vi.advanceTimersByTime(900);
		expect(toastState.shown).toBe(true);
	});

	test('close hides it at once and stops its timer', () => {
		toast('x', 5000, true);
		toastState.close();
		expect(toastState.shown).toBe(false);
		expect(toastState.closable).toBe(false);
		expect(vi.getTimerCount()).toBe(0);
	});

	test('while the check screen is open the message goes on it instead', () => {
		checkScreen.show();
		toast('Updating aGoldenGif…');
		expect(checkScreen.note).toBe('Updating aGoldenGif…');
		expect(toastState.shown).toBe(false);
	});
});

describe('checkScreen', () => {
	test('show resets it to "asking GitHub"', () => {
		checkScreen.done = true;
		checkScreen.title = 'Done';
		checkScreen.note = 'old';
		checkScreen.progress(50);
		checkScreen.show();
		expect(checkScreen).toMatchObject({
			open: true,
			done: false,
			title: 'Checking for updates…',
			appsLine: { bold: '', rest: 'asking GitHub…' },
			note: '',
			barShown: false
		});
		checkScreen.hide();
		expect(checkScreen.open).toBe(false);
	});

	test('progress shows the bar, never thinner than 3%', () => {
		checkScreen.progress(0);
		expect(checkScreen.barShown).toBe(true);
		expect(checkScreen.barWidth).toBe('3%');
		checkScreen.progress(42);
		expect(checkScreen.barWidth).toBe('42%');
	});

	test('offerUpdate waits for the answer, then clears the offer', async () => {
		const offered = checkScreen.offerUpdate();
		expect(checkScreen.respond).toBeTypeOf('function');
		checkScreen.respond?.(true);
		expect(checkScreen.respond).toBeNull();
		await expect(offered).resolves.toBe(true);
		const later = checkScreen.offerUpdate();
		checkScreen.respond?.(false);
		await expect(later).resolves.toBe(false);
	});
});

describe('checkButton', () => {
	test('start: busy, with the checking words', () => {
		checkButton.start();
		expect(checkButton).toMatchObject({
			busy: true,
			faded: false,
			label: 'Checking for updates…'
		});
	});

	test('finish shows the result, fades after 2.5 s, back to the usual words 0.3 s later', () => {
		checkButton.start();
		checkButton.finish('2 updates');
		expect(checkButton.busy).toBe(false);
		expect(checkButton.label).toBe('2 updates');
		vi.advanceTimersByTime(2500);
		expect(checkButton.faded).toBe(true);
		expect(checkButton.label).toBe('2 updates');
		vi.advanceTimersByTime(300);
		expect(checkButton.faded).toBe(false);
		expect(checkButton.label).toBe('Check for updates');
	});

	test('starting again during the fade keeps the checking words', () => {
		checkButton.finish('Up to date');
		vi.advanceTimersByTime(2600);
		checkButton.start();
		vi.advanceTimersByTime(5000);
		expect(checkButton.label).toBe('Checking for updates…');
		expect(checkButton.faded).toBe(false);
	});
});

describe('overlays.askAdmin', () => {
	test('asks with the app’s name and what it gains, and resolves with the answer', async () => {
		const asked = overlays.askAdmin(app({ name: 'aGoldenSpecs', adminCan: ['read sensors'] }));
		expect(overlays.adminQuestion).toMatchObject({ name: 'aGoldenSpecs', can: ['read sensors'] });
		overlays.adminQuestion?.respond(true);
		expect(overlays.adminQuestion).toBeNull();
		await expect(asked).resolves.toBe(true);
	});

	test('No resolves false', async () => {
		const asked = overlays.askAdmin(app());
		overlays.adminQuestion?.respond(false);
		await expect(asked).resolves.toBe(false);
	});
});
