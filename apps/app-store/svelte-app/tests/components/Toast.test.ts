import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Toast from '#lib/components/Toast.svelte';
import { checkScreen, textSize, toast, toastState } from '#lib/state/index.js';

// the toast is always in the page (role status, so screen readers hear it); the `show` class slides it in
const box = (): HTMLElement => screen.getByRole('status');

beforeEach(() => {
	vi.useFakeTimers();
	toastState.close();
	checkScreen.hide();
});
afterEach(() => {
	vi.useRealTimers();
});

test('hidden until a message comes, then shown until its time is up', () => {
	render(Toast);
	expect(box()).not.toHaveClass('show');
	toast('Saved', 2000);
	flushSync();
	expect(box()).toHaveClass('show');
	expect(box()).toHaveTextContent('Saved');
	expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
	vi.advanceTimersByTime(2000);
	flushSync();
	expect(box()).not.toHaveClass('show');
});

test('a closable toast has a ✕ that closes it', async () => {
	vi.useRealTimers();
	render(Toast);
	toast('aGoldenGif is open', 60000, true);
	flushSync();
	expect(box()).toHaveClass('show', 'closable');
	await userEvent.click(screen.getByRole('button', { name: 'Close' }));
	expect(toastState.shown).toBe(false);
	expect(box()).not.toHaveClass('show');
	expect(box()).not.toHaveClass('closable');
});

test('the text size toast shows only after a change, with the new size', () => {
	const { container } = render(Toast);
	const sizeToast = (): HTMLElement | null => container.querySelector('.text-size-toast');
	expect(textSize.toastVisible).toBeNull();
	expect(sizeToast()).toBeNull();
	textSize.bigger();
	flushSync();
	expect(sizeToast()).toHaveTextContent('Text size 110%');
	expect(sizeToast()).toHaveStyle({ opacity: '1' });
	vi.advanceTimersByTime(1200);
	flushSync();
	expect(sizeToast()).toHaveStyle({ opacity: '0' });
	textSize.reset();
});
