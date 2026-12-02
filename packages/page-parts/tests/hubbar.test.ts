import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { BAR_APPS, HUB_URL } from '../src/hubbar/apps.js';
import HubBarView from '../src/hubbar/HubBar.svelte';
import HubBarCard from '../src/hubbar/HubBarCard.svelte';
import { HubBar, otherApps, ROLL_MS } from '../src/hubbar/hubBar.svelte.js';

beforeEach(() => {
	localStorage.clear();
	vi.useFakeTimers();
});
afterEach(() => {
	// also when a test failed half way: the page shown again, window.open as it was
	Reflect.deleteProperty(document, 'hidden');
	vi.restoreAllMocks();
	vi.useRealTimers();
});

const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });

test('the bar goes through every other app, never the one it is in', () => {
	expect(otherApps('aGoldenTimer').map((a) => a.name)).not.toContain('aGoldenTimer');
	expect(otherApps('aGoldenTimer')).toHaveLength(BAR_APPS.length - 1);
	expect(otherApps('Something else')).toHaveLength(BAR_APPS.length);
});

test('off until turned on; the choice is kept in ag-hubbar', () => {
	expect(new HubBar('aGoldenTimer').shown).toBe(false);
	new HubBar('aGoldenTimer').setShown(true);
	expect(localStorage.getItem('ag-hubbar')).toBe('1');
	expect(new HubBar('aGoldenTimer').shown).toBe(true);
});

test('it moves on to the next app every few seconds, around the list, not while the page is hidden', () => {
	const bar = new HubBar('aGoldenTimer', () => 0);
	const stop = bar.start();
	onTestFinished(stop);
	const first = bar.current?.name;
	vi.advanceTimersByTime(ROLL_MS);
	expect(bar.current?.name).not.toBe(first);
	Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
	const now = bar.current?.name;
	vi.advanceTimersByTime(ROLL_MS * 3);
	expect(bar.current?.name).toBe(now);
	Reflect.deleteProperty(document, 'hidden');
	for (let i = 0; i < bar.apps.length; i++) bar.next();
	expect(bar.current?.name).toBe(now);
});

test('shown: an app, "Get aGoldenHub" to its page, and ✕ hides it; the page leaves room for it', async () => {
	const bar = new HubBar('aGoldenTimer', () => 0);
	bar.setShown(true);
	render(HubBarView, { props: { bar } });
	expect(screen.getByRole('complementary', { name: 'More aGolden apps' })).toBeInTheDocument();
	expect(screen.getByText(bar.current?.name ?? '')).toBeInTheDocument();
	const open = vi.spyOn(window, 'open').mockReturnValue(null);
	await user().click(screen.getByRole('button', { name: 'Get aGoldenHub' }));
	expect(open).toHaveBeenCalledWith(HUB_URL, '_blank', 'noopener');
	expect(document.documentElement).toHaveClass('ag-hb-on');
	await user().click(screen.getByRole('button', { name: /Hide the bar/ }));
	expect(screen.queryByRole('complementary')).toBeNull();
	expect(document.documentElement).not.toHaveClass('ag-hb-on');
	expect(localStorage.getItem('ag-hubbar')).toBe('0');
});

test('the Settings card turns the bar on', async () => {
	const bar = new HubBar('aGoldenTimer');
	render(HubBarCard, { props: { bar } });
	expect(screen.getByText('aGoldenHub')).toBeInTheDocument();
	await user().click(screen.getByRole('checkbox', { name: /Show the aGoldenHub bar/ }));
	expect(bar.shown).toBe(true);
});
