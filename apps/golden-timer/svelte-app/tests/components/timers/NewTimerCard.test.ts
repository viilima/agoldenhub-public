import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { randomTimer } from '#lib/components/random/index.js';
import { timesUp } from '#lib/components/timesup/index.js';
import { NewTimerCard, timers } from '#lib/components/timers/index.js';
import { logPrefs } from '#lib/state/index.js';

// components share the page's one Svelte, so the timers are reset rather than loaded fresh
function reset(): void {
	localStorage.clear();
	localStorage.setItem('ff.autoOffV2', 'true');
	timers.restore();
	timers.load();
	logPrefs.setNotes(false);
	randomTimer.stop();
	randomTimer.setPart('minM', 1);
	randomTimer.setPart('minS', 30);
	randomTimer.setPart('maxM', 4);
	randomTimer.setPart('maxS', 30);
}

const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
const radio = (name: RegExp): HTMLInputElement => screen.getByRole('radio', { name });
const field = (name: string): HTMLInputElement => screen.getByRole('spinbutton', { name });
const button = (name: string): HTMLElement => screen.getByRole('button', { name });
const category = (): HTMLSelectElement => screen.getByRole('combobox', { name: 'Category' });

beforeEach(() => {
	vi.useFakeTimers();
	reset();
});
afterEach(() => {
	timesUp.dismiss();
	timers.restore();
	vi.useRealTimers();
});

test('at first: the 5m break chosen, Break as category, no note box, no presets', () => {
	render(NewTimerCard);
	expect(screen.getByRole('heading', { name: 'New timer' })).toBeInTheDocument();
	expect(screen.getAllByRole('radio')).toHaveLength(5);
	expect(radio(/^5m break 4:30$/)).toBeChecked();
	expect(radio(/^30m lunch 29:30$/)).not.toBeChecked();
	expect(category().value).toBe('break');
	expect(screen.queryByRole('textbox', { name: 'Note' })).not.toBeInTheDocument();
	expect(screen.queryByText('Presets')).not.toBeInTheDocument();
});

test('Start timer starts the chosen break', async () => {
	render(NewTimerCard);
	await user().click(radio(/15m break/));
	expect(category().value).toBe('break');
	await user().click(button('Start timer'));
	expect(timers.list).toEqual([
		expect.objectContaining({ label: '15m break', dur: 870_000, state: 'running' })
	]);
});

test('a category chosen names the timer after it', async () => {
	render(NewTimerCard);
	await user().selectOptions(category(), 'Reading');
	await user().click(button('Start timer'));
	expect(timers.list[0]).toMatchObject({ label: 'Reading', cat: 'reading' });
	expect(JSON.parse(localStorage.getItem('ff.tform') ?? 'null')).toMatchObject({ cat: 'reading' });
});

test('Custom: a name, a length and quick lengths', async () => {
	render(NewTimerCard);
	await user().click(radio(/Custom/));
	expect(category().value).toBe('custom');
	expect(field('Minutes').value).toBe('5');
	await user().click(button('15 min'));
	expect(field('Hours').value).toBe('0');
	expect(field('Minutes').value).toBe('15');
	await user().type(screen.getByRole('textbox', { name: 'Custom name (optional)' }), 'Tea');
	await user().click(button('Start timer'));
	expect(timers.list[0]).toMatchObject({ label: 'Tea', dur: 900_000, cat: 'custom' });
	expect(screen.getByRole('textbox', { name: 'Custom name (optional)' })).toHaveValue('');
});

test('Custom: a typed length over 24 h becomes 24 h; nothing is refused with a reason', async () => {
	render(NewTimerCard);
	await user().click(radio(/Custom/));
	await user().clear(field('Hours'));
	await user().type(field('Hours'), '30');
	await user().tab();
	expect(field('Hours').value).toBe('24');
	expect(field('Minutes').value).toBe('0');
	await user().clear(field('Hours'));
	await user().type(field('Hours'), '0');
	await user().tab();
	await user().click(button('Start timer'));
	expect(screen.getByText('Set at least 1 second.')).toBeInTheDocument();
	expect(timers.list).toEqual([]);
});

test('Random: the random timer’s own range, its quick ranges, and no preset', async () => {
	render(NewTimerCard);
	await user().click(radio(/Random/));
	expect(field('Shortest minutes').value).toBe('1');
	expect(field('Longest seconds').value).toBe('30');
	expect(screen.queryByRole('button', { name: 'Save as preset' })).not.toBeInTheDocument();
	await user().click(button('5–20 s'));
	expect(randomTimer.range).toMatchObject({ minM: 0, minS: 5, maxM: 0, maxS: 20 });
	expect(field('Shortest seconds').value).toBe('5');
	await user().clear(field('Longest minutes'));
	await user().type(field('Longest minutes'), '2');
	await user().tab();
	expect(randomTimer.range.maxM).toBe(2);
	await user().click(button('Start timer'));
	expect(timers.list[0]?.label).toBe('Random timer');
});

test('the note box shows while Settings shows notes; the note goes with the timer', async () => {
	logPrefs.setNotes(true);
	render(NewTimerCard);
	await user().type(screen.getByRole('textbox', { name: 'Note' }), 'call back');
	await user().click(button('Start timer'));
	expect(timers.list).toHaveLength(1);
	expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue('');
});

test('Save as preset adds a chip; a tap starts it, × removes it', async () => {
	render(NewTimerCard);
	await user().click(button('Save as preset'));
	expect(screen.getByText('Presets')).toBeInTheDocument();
	await user().click(button('Start 5m break'));
	expect(timers.list[0]).toMatchObject({ label: '5m break', dur: 270_000 });
	await user().click(button('Remove preset 5m break'));
	expect(screen.queryByRole('button', { name: 'Start 5m break' })).not.toBeInTheDocument();
	expect(timers.list).toHaveLength(1);
});

test('the 21st timer is refused with a reason', async () => {
	for (let i = 0; i < 20; i++) timers.start({ label: `T${i}`, cat: 'custom', dur: 60_000 });
	render(NewTimerCard);
	await user().click(button('Start timer'));
	expect(
		screen.getByText('You can run up to 20 timers at once. Finish or cancel one first.')
	).toBeInTheDocument();
});
