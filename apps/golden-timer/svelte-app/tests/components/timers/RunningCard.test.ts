import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { randomTimer } from '#lib/components/random/index.js';
import { timesUp } from '#lib/components/timesup/index.js';
import { RunningCard, timers } from '#lib/components/timers/index.js';

const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
const card = (name: string): HTMLElement => screen.getByRole('listitem', { name });
const inCard = (name: string, button: string): HTMLElement =>
	within(card(name)).getByRole('button', { name: button });

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date(2026, 0, 1, 10, 3, 0));
	localStorage.clear();
	localStorage.setItem('ff.autoOffV2', 'true');
	timers.restore();
	randomTimer.stop();
	randomTimer.setHide(false);
});
afterEach(() => {
	timesUp.dismiss();
	timers.restore();
	randomTimer.stop();
	vi.useRealTimers();
});

test('nothing running: it says so', () => {
	render(RunningCard);
	expect(screen.getByRole('heading', { name: 'Running' })).toBeInTheDocument();
	expect(screen.getByText(/^No timers running\./)).toBeInTheDocument();
});

test('a running timer counts down with its name, state and estimated end', async () => {
	timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 });
	render(RunningCard);
	expect(within(card('Tea')).getByText('01:00')).toBeInTheDocument();
	expect(within(card('Tea')).getByText('Running')).toBeInTheDocument();
	expect(within(card('Tea')).getByText(/^of 01:00 · Est\. done .*10:04/)).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(15_000);
	expect(within(card('Tea')).getByText('00:45')).toBeInTheDocument();
});

test('Pause, Resume, +1 min and Cancel', async () => {
	timers.start({ label: 'Tea', cat: 'custom', dur: 60_000 });
	render(RunningCard);
	await user().click(inCard('Tea', 'Pause'));
	expect(within(card('Tea')).getByText('Paused · of 01:00')).toBeInTheDocument();
	await user().click(inCard('Tea', '+1 min'));
	expect(within(card('Tea')).getByText('02:00')).toBeInTheDocument();
	await user().click(inCard('Tea', 'Resume'));
	expect(inCard('Tea', 'Pause')).toBeInTheDocument();
	await user().click(inCard('Tea', 'Cancel'));
	expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
	expect(screen.getByText(/^No timers running\./)).toBeInTheDocument();
});

test('several at once, each with its own buttons', async () => {
	timers.start({ label: 'A', cat: 'custom', dur: 60_000 });
	timers.start({ label: 'B', cat: 'break', dur: 30_000 });
	render(RunningCard);
	expect(screen.getAllByRole('listitem')).toHaveLength(2);
	await user().click(inCard('B', 'Cancel'));
	expect(screen.getAllByRole('listitem')).toHaveLength(1);
	expect(card('A')).toBeInTheDocument();
});

test('when it rings: Done!, Dismiss and Run again', async () => {
	timers.start({ label: 'Tea', cat: 'custom', dur: 5000 });
	render(RunningCard);
	await vi.advanceTimersByTimeAsync(5000);
	expect(within(card('Tea')).getByText('Done!')).toBeInTheDocument();
	expect(timesUp.titles).toEqual(['Tea']);
	await user().click(inCard('Tea', 'Run again'));
	expect(within(card('Tea')).getByText('00:05')).toBeInTheDocument();
	expect(timesUp.ringing).toBe(false);
	await vi.advanceTimersByTimeAsync(5000);
	await user().click(inCard('Tea', 'Dismiss'));
	expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
});

test('the random timer shows while it runs, driven through it', async () => {
	randomTimer.setQuick({ from: 60, to: 60 });
	randomTimer.start();
	render(RunningCard);
	const random = card('Random timer');
	expect(within(random).getByText('from the coin page')).toBeInTheDocument();
	expect(within(random).getByText('01:00')).toBeInTheDocument();
	await user().click(inCard('Random timer', 'Pause'));
	expect(randomTimer.phase).toBe('paused');
	await user().click(inCard('Random timer', '+1 min'));
	expect(within(card('Random timer')).getByText('02:00')).toBeInTheDocument();
	await user().click(inCard('Random timer', 'Resume'));
	expect(randomTimer.phase).toBe('running');
	await user().click(inCard('Random timer', 'Stop'));
	expect(randomTimer.phase).toBe('idle');
	expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
});

test('a secret random timer shows ??:?? and a secret length; ringing, Dismiss ends it', async () => {
	randomTimer.setHide(true);
	randomTimer.setQuick({ from: 5, to: 5 });
	randomTimer.start();
	render(RunningCard);
	expect(within(card('Random timer')).getByText('??:??')).toBeInTheDocument();
	expect(within(card('Random timer')).getByText('secret length')).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(5000);
	expect(within(card('Random timer')).getByText('Done!')).toBeInTheDocument();
	await user().click(inCard('Random timer', 'Dismiss'));
	expect(randomTimer.phase).toBe('idle');
});

test('an alarm’s countdown: when it rings (the weekday when not today), only Turn off this alarm', async () => {
	const at = new Date(2026, 0, 2, 7, 30).getTime();
	timers.syncAlarms([{ alarm: 'a1', label: '⏰ Wake · 07:30', at }], new Set(['a1']));
	render(RunningCard);
	const alarm = card('⏰ Wake · 07:30');
	expect(within(alarm).getByText(/^Rings \S+ 7:30/)).toBeInTheDocument();
	expect(within(alarm).queryByRole('button', { name: 'Pause' })).toBeNull();
	expect(within(alarm).queryByRole('button', { name: '+1 min' })).toBeNull();
	await user().click(inCard('⏰ Wake · 07:30', 'Turn off this alarm'));
	expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
});

test('an alarm’s countdown today shows only the time; ringing, it has Dismiss but no Run again', async () => {
	const at = new Date(2026, 0, 1, 10, 4).getTime();
	timers.syncAlarms([{ alarm: 'a1', label: 'Wake', at }], new Set(['a1']));
	render(RunningCard);
	expect(within(card('Wake')).getByText(/^Rings 10:04/)).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(60_000);
	expect(within(card('Wake')).getByText('Done!')).toBeInTheDocument();
	expect(within(card('Wake')).queryByRole('button', { name: 'Run again' })).toBeNull();
	await user().click(inCard('Wake', 'Dismiss'));
	expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
});
