import { createRawSnippet } from 'svelte';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AlarmsCard, alarms } from '#lib/components/alarms/index.js';
import { timesUp } from '#lib/components/timesup/index.js';
import { RunningCard, timers } from '#lib/components/timers/index.js';

const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
const row = (name: string): HTMLElement => screen.getByRole('listitem', { name });
// Thursday 1 January 2026, 10:03
const NOW = new Date(2026, 0, 1, 10, 3, 0).getTime();

/** as App starts them, with what is saved */
function start(saved: unknown[] = []): void {
	localStorage.setItem('ff.alarms', JSON.stringify(saved));
	alarms.restore();
	timers.restore();
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
	localStorage.clear();
	start();
});
afterEach(() => {
	timesUp.dismiss();
	localStorage.clear();
	start();
	vi.useRealTimers();
});

test('no alarms: it says so', () => {
	render(AlarmsCard);
	expect(screen.getByRole('heading', { name: 'Alarms' })).toBeInTheDocument();
	expect(screen.getByText('No alarms yet.')).toBeInTheDocument();
});

test('a time, a name and days, then Add alarm: listed with its days and next ring, and counting down', async () => {
	render(AlarmsCard);
	render(RunningCard);
	const u = user();
	const time = screen.getByLabelText('Alarm time');
	await u.clear(time);
	await u.type(time, '06:45');
	await u.type(screen.getByRole('textbox', { name: 'Alarm name' }), 'Gym');
	const days = screen.getByRole('group', { name: 'Repeat on' });
	await u.click(within(days).getByRole('button', { name: 'Mon' }));
	await u.click(within(days).getByRole('button', { name: 'Fri' }));
	expect(within(days).getByRole('button', { name: 'Fri' })).toHaveAttribute('aria-pressed', 'true');
	await u.click(screen.getByRole('button', { name: 'Add alarm' }));
	const gym = row('Gym 06:45');
	expect(within(gym).getByText(/^Mon Fri · next Fri/)).toBeInTheDocument();
	expect(within(gym).getByRole('checkbox', { name: 'Gym 06:45 on' })).toBeChecked();
	expect(screen.getByRole('listitem', { name: '⏰ Gym · 06:45' })).toBeInTheDocument();
	expect(screen.getByRole('textbox', { name: 'Alarm name' })).toHaveValue('');
	expect(within(days).getByRole('button', { name: 'Fri' })).toHaveAttribute(
		'aria-pressed',
		'false'
	);
});

test('days with a name of their own: Once, Weekdays, Weekends, Every day', () => {
	const alarm = (id: string, days: number[]) => ({
		id,
		time: '08:00',
		name: id,
		days,
		on: false,
		last: 0
	});
	start([
		alarm('a', []),
		alarm('b', [1, 2, 3, 4, 5]),
		alarm('c', [0, 6]),
		alarm('d', [0, 1, 2, 3, 4, 5, 6])
	]);
	render(AlarmsCard);
	expect(row('a 08:00')).toHaveTextContent('Once');
	expect(row('b 08:00')).toHaveTextContent('Weekdays');
	expect(row('c 08:00')).toHaveTextContent('Weekends');
	expect(row('d 08:00')).toHaveTextContent('Every day');
	expect(row('a 08:00')).not.toHaveTextContent('next');
});

test('no time picked: it says to pick one', async () => {
	render(AlarmsCard);
	await user().clear(screen.getByLabelText('Alarm time'));
	await user().click(screen.getByRole('button', { name: 'Add alarm' }));
	expect(screen.getByText('Pick a time first.')).toBeInTheDocument();
	expect(alarms.list).toEqual([]);
});

test('the switch turns it off and on; its countdown goes and comes back', async () => {
	start([{ id: 'a1', time: '11:00', name: '', days: [], on: true, last: 0 }]);
	render(AlarmsCard);
	render(RunningCard);
	const toggle = screen.getByRole('checkbox', { name: 'Alarm 11:00 on' });
	await user().click(toggle);
	expect(alarms.list[0]?.on).toBe(false);
	expect(screen.queryByRole('listitem', { name: '⏰ Alarm · 11:00' })).toBeNull();
	await user().click(toggle);
	expect(screen.getByRole('listitem', { name: '⏰ Alarm · 11:00' })).toBeInTheDocument();
});

test('Delete asks again; the second tap deletes it', async () => {
	start([{ id: 'a1', time: '11:00', name: 'Call', days: [], on: true, last: 0 }]);
	render(AlarmsCard);
	await user().click(screen.getByRole('button', { name: 'Delete alarm Call 11:00' }));
	expect(alarms.list).toHaveLength(1);
	await user().click(within(row('Call 11:00')).getByRole('button', { name: 'Tap again' }));
	expect(alarms.list).toEqual([]);
	expect(screen.getByText('No alarms yet.')).toBeInTheDocument();
	expect(timers.list).toEqual([]);
});

test('when its time comes it rings; a one-time alarm’s switch goes off by itself', async () => {
	start([{ id: 'a1', time: '10:04', name: 'Tea', days: [], on: true, last: 0 }]);
	render(AlarmsCard);
	await vi.advanceTimersByTimeAsync(60_000);
	expect(timesUp.titles).toEqual(['⏰ Tea · 10:04']);
	expect(screen.getByRole('checkbox', { name: 'Tea 10:04 on' })).not.toBeChecked();
});

test('a warning App gives shows above the form', () => {
	const warning = createRawSnippet(() => ({ render: () => '<p>Notifications are off</p>' }));
	render(AlarmsCard, { props: { warning } });
	expect(screen.getByText('Notifications are off')).toBeInTheDocument();
});
