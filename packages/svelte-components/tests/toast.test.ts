import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ToastState } from '../src/toast.svelte.js';

let toastState: ToastState;
const toast = (message: string, ms?: number, closable?: boolean): void => {
	toastState.show(message, ms, closable);
};

beforeEach(() => {
	vi.useFakeTimers();
	toastState = new ToastState();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('ToastState', () => {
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

	test('divert can take a message elsewhere; the toast then stays as it was', () => {
		const elsewhere: string[] = [];
		let covered = true;
		toastState = new ToastState({
			divert: (message) => {
				if (covered) elsewhere.push(message);
				return covered;
			}
		});
		toast('Updating…');
		expect(elsewhere).toEqual(['Updating…']);
		expect(toastState.shown).toBe(false);
		covered = false;
		toast('Done');
		expect(toastState).toMatchObject({ message: 'Done', shown: true });
	});
});
