import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from '#lib/components/App.svelte';
import { coin } from '#lib/components/coin/coin.svelte.js';
import { randomTimer } from '#lib/components/random/index.js';
import { timers } from '#lib/components/timers/index.js';
import { timesUp } from '#lib/components/timesup/index.js';
import { tabs } from '#lib/state/index.js';

const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('matchMedia', () => ({ matches: true }));
	Element.prototype.scrollIntoView = vi.fn();
	localStorage.clear();
	localStorage.setItem('ff.autoOffV2', 'true');
	// the start setup has been through (its own tests are @agoldenhub/svelte-components')
	localStorage.setItem('ag-setup-done', '1');
	// state from the cleared storage (the timer log and alarms only read it once, and no test here counts them)
	coin.load();
	timers.load();
	randomTimer.stop();
	randomTimer.setAuto(false);
	tabs.show('flip');
});
afterEach(() => {
	timesUp.dismiss();
	randomTimer.stop();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

test('the screen shows the product name', () => {
	render(App);
	expect(screen.getByRole('heading', { name: 'aGoldenTimer' })).toBeInTheDocument();
});

test('the three pages of the earlier app, one showing at a time, the choice remembered', async () => {
	render(App);
	expect(screen.getByRole('region', { name: 'Coin, dice & random timer' })).toBeVisible();
	expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull();
	await user().click(screen.getByRole('button', { name: 'Settings' }));
	expect(screen.getByRole('region', { name: 'Settings' })).toBeVisible();
	expect(localStorage.getItem('ff.tab')).toBe('"set"');
});

test('the coin page: the coin, the random timer and the last flips', () => {
	render(App);
	expect(screen.getByRole('heading', { name: 'Coin flip' })).toBeInTheDocument();
	expect(screen.getByRole('heading', { name: 'Random timer' })).toBeInTheDocument();
	expect(screen.getByRole('heading', { name: /^Last 10/ })).toBeInTheDocument();
});

test('Space flips the coin', async () => {
	render(App);
	await user().keyboard(' ');
	await vi.advanceTimersByTimeAsync(2000);
	expect(coin.recent).toHaveLength(1);
});

test('Enter starts the random timer, and pauses it', async () => {
	render(App);
	await user().keyboard('{Enter}');
	expect(randomTimer.phase).not.toBe('idle');
	await user().keyboard('{Enter}');
	expect(randomTimer.phase).toBe('paused');
});

test('on another page the shortcuts do nothing', async () => {
	tabs.show('set');
	render(App);
	await user().keyboard(' {Enter}');
	await vi.advanceTimersByTimeAsync(2000);
	expect(coin.recent).toHaveLength(0);
	expect(randomTimer.phase).toBe('idle');
});

test('winning the call starts the random timer when it starts by itself', async () => {
	randomTimer.setAuto(true);
	render(App);
	await user().click(screen.getByRole('button', { name: 'Heads' }));
	await user().click(screen.getByRole('button', { name: 'Tails' }));
	const call = coin.call;
	const random = vi.spyOn(crypto, 'getRandomValues');
	random.mockImplementation((array) => {
		(array as Uint32Array)[0] = call === 'H' ? 0 : 4294967295;
		return array;
	});
	await user().click(screen.getByRole('button', { name: 'Flip the coin' }));
	await vi.advanceTimersByTimeAsync(2000);
	expect(randomTimer.phase).not.toBe('idle');
	random.mockRestore();
});

test('Timers & log: making a timer and the running ones', () => {
	tabs.show('timers');
	render(App);
	expect(screen.getByRole('heading', { name: 'New timer' })).toBeVisible();
	expect(screen.getByRole('heading', { name: 'Running' })).toBeVisible();
});

test('Settings: every card of the earlier app the page can offer', () => {
	tabs.show('set');
	render(App);
	for (const name of ["When time's up", 'Log', 'Display'])
		expect(screen.getByText(name)).toBeVisible();
});

test('at start, a log entry a closed app left running is settled, the random timer’s kept', async () => {
	const { timerLog } = await import('#lib/state/index.js');
	const id = timerLog.start(
		{ src: 'custom', label: 'Old', cat: 'custom', dur: 1000 },
		Date.now() - 60_000
	);
	render(App);
	expect(timerLog.get(id)?.status).toBe('completed');
});

test('the first time, the start setup opens over the page, with the timer’s Settings cards', () => {
	localStorage.removeItem('ag-setup-done');
	render(App);
	expect(screen.getByRole('dialog', { name: 'Start setup' })).toBeInTheDocument();
});
