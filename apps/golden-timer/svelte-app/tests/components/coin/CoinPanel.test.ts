import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { coin } from '#lib/components/coin/coin.svelte.js';
import { CoinPanel } from '#lib/components/coin/index.js';
import type { CallWonOutcome } from '#lib/components/coin/index.js';

const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });

function show(oncallwon: () => CallWonOutcome = () => 'started', autostart = false) {
	coin.load();
	render(CoinPanel, { oncallwon, autostart });
}

const stat = (name: string): string =>
	screen.getByText(name, { selector: 'dt' }).nextElementSibling?.textContent ?? '';

beforeEach(() => {
	localStorage.clear();
	coin.load();
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

test('the coin panel: a coin, "Heads", the call off with its hint, empty stats', () => {
	show();
	expect(screen.getByRole('heading', { name: 'Coin flip' })).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Flip the coin' })).toBeInTheDocument();
	expect(screen.getByText('Heads', { selector: '[aria-live]' })).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Off', pressed: true })).toBeInTheDocument();
	expect(screen.getByText('Pick heads or tails to make a call.')).toBeInTheDocument();
	expect(stat('Heads')).toBe('0');
	expect(stat('Streak')).toBe('–');
});

test('the idle hint follows the call and whether the timer starts by itself', async () => {
	show(() => 'started', true);
	await user.click(screen.getByRole('button', { name: 'Tails' }));
	expect(screen.getByText('Timer starts if it lands on tails.')).toBeInTheDocument();
	expect(localStorage.getItem('ff.call')).toBe('"T"');
});

test('without auto-start the hint says the call alone does not start it', async () => {
	show();
	await user.click(screen.getByRole('button', { name: 'Heads' }));
	expect(
		screen.getByText("Auto-start is off. Landing on heads won't start the timer.")
	).toBeInTheDocument();
});

test('Flip lands, counts, and a won call shows what the timer did', async () => {
	vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => array);
	const oncallwon = vi.fn<() => CallWonOutcome>(() => 'started');
	show(oncallwon);
	await user.click(screen.getByRole('button', { name: 'Heads' }));
	await user.click(screen.getByRole('button', { name: 'Flip' }));
	expect(screen.getByText('…')).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(1650);
	expect(oncallwon).toHaveBeenCalledOnce();
	expect(screen.getByText('You called it! Random timer started.')).toBeInTheDocument();
	expect(stat('Heads')).toBe('1');
	expect(stat('Streak')).toBe('1× H');
});

test('a miss says what landed', async () => {
	vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => array);
	show();
	await user.click(screen.getByRole('button', { name: 'Tails' }));
	await user.click(screen.getByRole('button', { name: 'Flip the coin' }));
	await vi.advanceTimersByTimeAsync(1650);
	expect(screen.getByText('Heads. Not your call, so no timer.')).toBeInTheDocument();
});

test('a timer already running is said so', async () => {
	vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => array);
	show(() => 'busy');
	await user.click(screen.getByRole('button', { name: 'Heads' }));
	screen.getByRole('button', { name: 'Flip the coin' }).focus();
	await user.keyboard('{Enter}');
	await vi.advanceTimersByTimeAsync(1650);
	expect(screen.getByText('You called it, but a timer is already running.')).toBeInTheDocument();
});

test('a die: its own buttons, numbers to call, stats, and a roll', async () => {
	vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => array);
	show(() => 'ready');
	await user.click(screen.getByRole('button', { name: 'd6' }));
	expect(screen.getByRole('heading', { name: 'Dice roll' })).toBeInTheDocument();
	expect(screen.queryByRole('button', { name: 'Best of 3' })).toBeNull();
	expect(
		screen.getByText('Pick a number from 1 to 6. If the die lands on it, you go to the timer.')
	).toBeInTheDocument();
	const numbers = screen.getByRole('group', { name: 'Your number' });
	expect(within(numbers).getAllByRole('button')).toHaveLength(7);
	await user.click(within(numbers).getByRole('button', { name: '1' }));
	expect(screen.getByText("If the d6 lands on 1, you're taken to the timer.")).toBeInTheDocument();
	await user.click(screen.getByRole('button', { name: 'Roll d6' }));
	await vi.advanceTimersByTimeAsync(1300);
	expect(screen.getByText('Rolled 1', { selector: '[aria-live]' })).toBeInTheDocument();
	expect(
		screen.getByText('You called it! The timer is ready below. Press Start when you are.')
	).toBeInTheDocument();
	expect(stat('Rolls')).toBe('1');
	expect(stat('Your number')).toBe('1× 1');
	expect(stat('Average')).toBe('1.0');
});

test('a missed number names both', async () => {
	vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => array);
	show();
	await user.click(screen.getByRole('button', { name: 'd8' }));
	await user.click(screen.getByRole('button', { name: '5' }));
	await user.click(screen.getByRole('button', { name: 'Roll the die' }));
	await vi.advanceTimersByTimeAsync(1300);
	expect(screen.getByText('Rolled 1. Not your number (5), so no timer.')).toBeInTheDocument();
});

test('Reset stats clears the coin stats', async () => {
	localStorage.setItem('ff.coin', JSON.stringify({ h: 4, t: 2, hist: ['H', 'H'] }));
	show();
	expect(stat('Streak')).toBe('2× H');
	await user.click(screen.getByRole('button', { name: 'Reset stats' }));
	expect(stat('Heads')).toBe('0');
	expect(screen.getByText('Stats cleared')).toBeInTheDocument();
});

test('Best of 3 shows the running score and the winner', async () => {
	// heads, heads: the random source gives 0, so every flip is heads
	vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => array);
	show();
	await user.click(screen.getByRole('button', { name: 'Best of 3' }));
	expect(screen.getByRole('button', { name: 'Best of 3' })).toBeDisabled();
	await vi.advanceTimersByTimeAsync(1650);
	expect(screen.getByText('Heads 1 – 0 Tails')).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(500 + 1650 + 500);
	expect(screen.getByText('Heads wins 2–0')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Best of 3' })).toBeEnabled();
});

test('the flip sound: the default, a picked file, back to the default', async () => {
	vi.useRealTimers();
	show();
	expect(screen.getByText('Coin flip', { selector: 'span' })).toBeInTheDocument();
	expect(screen.queryByRole('button', { name: 'Use default' })).toBeNull();
	await userEvent.upload(
		screen.getByLabelText('Choose sound'),
		new File(['abc'], 'clink.mp3', { type: 'audio/mpeg' })
	);
	expect(await screen.findByText('clink.mp3')).toBeInTheDocument();
	await userEvent.click(screen.getByRole('button', { name: 'Use default' }));
	expect(screen.getByText('Coin flip', { selector: 'span' })).toBeInTheDocument();
});

test('a sound file over 3 MB is refused', async () => {
	vi.useRealTimers();
	show();
	await userEvent.upload(
		screen.getByLabelText('Choose sound'),
		new File([new Uint8Array(3 * 1024 * 1024 + 1)], 'long.mp3', { type: 'audio/mpeg' })
	);
	expect(
		await screen.findByText('That file is over 3 MB. Pick a shorter clip.')
	).toBeInTheDocument();
});
