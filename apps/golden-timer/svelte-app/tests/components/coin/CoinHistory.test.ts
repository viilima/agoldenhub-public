import { render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { coin } from '#lib/components/coin/coin.svelte.js';
import { CoinHistory } from '#lib/components/coin/index.js';

const NOW = new Date(2026, 11, 2, 12, 0, 0).getTime();

/** shows the panel with what is saved now */
function show() {
	coin.load();
	render(CoinHistory);
}

const rows = (): string[] =>
	screen.queryAllByRole('listitem').map((row) => row.textContent.replace(/\s+/g, ' ').trim());

beforeEach(() => {
	localStorage.clear();
	coin.load();
	vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
});

test('with no flips or rolls it says what will show', () => {
	show();
	expect(
		screen.getByText('No flips or rolls yet. Each one shows up here with the time you made it.')
	).toBeInTheDocument();
	expect(screen.queryByRole('list')).toBeNull();
});

test('flips and rolls, newest first, with the die, the timer tag and how long ago', () => {
	localStorage.setItem(
		'ff.coin',
		JSON.stringify({ h: 1, t: 0, hist: ['H'], log: [{ r: 'H', t: NOW - 5 * 60_000, timer: true }] })
	);
	localStorage.setItem(
		'ff.dice',
		JSON.stringify({ sides: 6, picks: {}, log: [{ d: 6, n: 3, t: NOW - 12_000 }] })
	);
	show();
	const [roll, flip] = rows();
	expect(roll).toMatch(/^3 d6 .*12 s ago$/);
	expect(flip).toMatch(/^H .*Timer started 5 min ago$/);
	expect(screen.getByTitle('d6: rolled 3')).toBeInTheDocument();
	expect(screen.getByTitle('Heads')).toBeInTheDocument();
});

test('a result from another day shows its date', () => {
	localStorage.setItem(
		'ff.coin',
		JSON.stringify({ h: 0, t: 1, hist: ['T'], log: [{ r: 'T', t: NOW - 3 * 86_400_000 }] })
	);
	show();
	expect(rows()[0]).toMatch(/(Nov 29|29 Nov), .*3 days ago$/);
});

test('only the last ten show', () => {
	const log = Array.from({ length: 14 }, (_, i) => ({ r: 'H', t: NOW - i * 1000 }));
	localStorage.setItem('ff.coin', JSON.stringify({ h: 14, t: 0, hist: [], log }));
	show();
	expect(rows()).toHaveLength(10);
});

test('"ago" is brought up to date by one clock', async () => {
	localStorage.setItem(
		'ff.coin',
		JSON.stringify({ h: 1, t: 0, hist: ['H'], log: [{ r: 'H', t: NOW - 50_000 }] })
	);
	show();
	expect(rows()[0]).toMatch(/50 s ago$/);
	await vi.advanceTimersByTimeAsync(15_000);
	expect(rows()[0]).toMatch(/1 min ago$/);
});

test('a new flip shows at the top at once', async () => {
	show();
	coin.addFlip('T', NOW + 1000);
	await vi.advanceTimersByTimeAsync(0);
	expect(rows()[0]).toMatch(/^T .*just now$/);
});
