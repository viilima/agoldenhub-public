import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { RandomPanel, randomTimer } from '#lib/components/random/index.js';
import { timesUp } from '#lib/components/timesup/index.js';

// components share the page's one Svelte, so the timer is reset rather than loaded fresh
function reset(): void {
	randomTimer.stop();
	randomTimer.setHide(false);
	randomTimer.setRepeat(false);
	randomTimer.setAuto(false);
	randomTimer.setPart('minM', 1);
	randomTimer.setPart('minS', 30);
	randomTimer.setPart('maxM', 4);
	randomTimer.setPart('maxS', 30);
	localStorage.clear();
	localStorage.setItem('ff.autoOffV2', 'true');
}

const field = (name: string): HTMLInputElement => screen.getByRole('spinbutton', { name });
const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal('matchMedia', () => ({ matches: false }));
	reset();
});
afterEach(() => {
	timesUp.dismiss();
	randomTimer.stop();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
});

test('shows the range, the quick ranges and a dial waiting to start', () => {
	render(RandomPanel);
	expect(screen.getByRole('heading', { name: 'Random timer' })).toBeInTheDocument();
	expect(field('Shortest minutes').value).toBe('1');
	expect(field('Shortest seconds').value).toBe('30');
	expect(field('Longest minutes').value).toBe('4');
	expect(field('Longest seconds').value).toBe('30');
	for (const name of ['5–20 s', '30 s–3 min', '1–10 min', '10–30 min'])
		expect(screen.getByRole('button', { name })).toBeInTheDocument();
	expect(screen.getByText('--:--')).toBeInTheDocument();
	expect(screen.getByText('Will go off somewhere between 01:30 and 04:30.')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled();
});

test('a typed number is tidied (90 s → 1 min more) and saved', async () => {
	render(RandomPanel);
	const seconds = field('Shortest seconds');
	await user().clear(seconds);
	await user().type(seconds, '90');
	await user().tab();
	expect(field('Shortest minutes').value).toBe('2');
	expect(seconds.value).toBe('30');
	expect(JSON.parse(localStorage.getItem('ff.timer3') ?? 'null')).toMatchObject({
		minM: '2',
		minS: '30'
	});
});

test('a quick range fills in both ends', async () => {
	render(RandomPanel);
	await user().click(screen.getByRole('button', { name: '5–20 s' }));
	expect(field('Shortest minutes').value).toBe('0');
	expect(field('Shortest seconds').value).toBe('5');
	expect(field('Longest seconds').value).toBe('20');
	expect(screen.getByText('Will go off somewhere between 00:05 and 00:20.')).toBeInTheDocument();
});

test('Start lights the fuse, it counts down, rings, and Dismiss ends it', async () => {
	randomTimer.setQuick({ from: 5, to: 5 });
	render(RandomPanel);
	await user().click(screen.getByRole('button', { name: 'Start' }));
	expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Stop' })).toBeEnabled();
	expect(screen.getByText(/^Fuse lit\. Est\. done/)).toBeInTheDocument();
	expect(screen.getByText('00:05')).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(2000);
	expect(screen.getByText('00:03')).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(3000);
	expect(screen.getByText('Time! That one was 00:05.')).toBeInTheDocument();
	expect(timesUp.ringing).toBe(true);
	await user().click(screen.getByRole('button', { name: 'Dismiss' }));
	expect(timesUp.ringing).toBe(false);
	expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
});

test('Pause and Resume; Stop goes back to the range', async () => {
	randomTimer.setQuick({ from: 60, to: 60 });
	render(RandomPanel);
	await user().click(screen.getByRole('button', { name: 'Start' }));
	await vi.advanceTimersByTimeAsync(10_000);
	await user().click(screen.getByRole('button', { name: 'Pause' }));
	expect(screen.getByText('Paused.')).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(30_000);
	expect(screen.getByText('00:50')).toBeInTheDocument();
	await user().click(screen.getByRole('button', { name: 'Resume' }));
	expect(screen.getByText(/^Resumed\./)).toBeInTheDocument();
	await user().click(screen.getByRole('button', { name: 'Stop' }));
	expect(screen.getByText('--:--')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled();
});

test('keeping the time secret shows ??:??', async () => {
	randomTimer.setHide(true);
	render(RandomPanel);
	expect(screen.getByText('??:??')).toBeInTheDocument();
	await user().click(screen.getByRole('button', { name: 'Start' }));
	expect(screen.getByText('??:??')).toBeInTheDocument();
	expect(screen.getByText("Fuse lit. It'll go off when it goes off.")).toBeInTheDocument();
});

test('a timer running before a reload shows again', () => {
	localStorage.setItem(
		'ff.rnd',
		JSON.stringify({ state: 'running', endAt: Date.now() + 42_000, remain: 0, total: 60_000 })
	);
	render(RandomPanel);
	expect(screen.getByText('00:42')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
	expect(screen.getByText(/^Still running\./)).toBeInTheDocument();
});

test('winning a call scrolls the panel into view, makes it glow and puts the focus on Start', async () => {
	// jsdom does not scroll
	const scroll = vi.fn();
	Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scroll });
	render(RandomPanel);
	const panel = screen.getByRole('region', { name: 'Random timer' });
	expect(randomTimer.answerCall()).toBe('ready');
	await vi.advanceTimersByTimeAsync(0);
	expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
	expect(panel).toHaveClass('called');
	await vi.advanceTimersByTimeAsync(500);
	expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus();
	await vi.advanceTimersByTimeAsync(1400);
	expect(panel).not.toHaveClass('called');
});
