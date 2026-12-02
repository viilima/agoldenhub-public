import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LogPanel } from '#lib/components/log/index.js';
import { logPrefs, timerLog } from '#lib/state/index.js';
import { dec, entry, MIN, NOW, reset, saved, seed } from './fixtures.js';

const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
const names = (): string[] =>
	screen
		.queryAllByRole('listitem')
		.filter((li) => li.classList.contains('entry'))
		.map((li) => li.querySelector('.name')?.textContent ?? '');
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
	vi.useFakeTimers({ now: NOW });
	reset();
});

afterEach(() => {
	vi.useRealTimers();
});

test('an empty log says what will show, and when the log moves to the archive', () => {
	render(LogPanel);
	expect(screen.getByRole('heading', { name: 'Timer log' })).toBeInTheDocument();
	expect(
		screen.getByText(
			'Nothing logged yet. Every timer you start, including random timers, shows up here.'
		)
	).toBeInTheDocument();
	expect(
		screen.getByText('Finished timers move to the Archive at midnight (in 12 h).')
	).toBeInTheDocument();
	expect(button('Log (0)')).toHaveAttribute('aria-pressed', 'true');
});

test('entries show newest first with status, times, length and the four stats', () => {
	seed([
		entry({
			id: 'a',
			label: 'Break',
			cat: 'break',
			start: dec(2, 9),
			end: dec(2, 9, 15),
			dur: 15 * MIN,
			ran: 15 * MIN
		}),
		entry({
			id: 'b',
			label: 'Lunch',
			cat: 'lunch',
			start: dec(2, 11),
			end: dec(2, 11, 20),
			dur: 30 * MIN,
			ran: 20 * MIN,
			status: 'cancelled'
		})
	]);
	render(LogPanel);
	expect(names()).toEqual(['Lunch', 'Break']);
	const [lunch, brk] = screen.getAllByRole('listitem');
	expect(lunch).toHaveTextContent(/Cancelled.*Started Today, .*Stopped .*Set 30:00 · Ran 20:00/);
	expect(brk).toHaveTextContent(/Finished.*Completed .*Set 15:00/);
	const stats = screen.getByText('Top category', { selector: 'dt' }).parentElement;
	expect(stats).toHaveTextContent('Lunch');
	expect(
		screen.getByText('Timers this week', { selector: 'dt' }).nextElementSibling
	).toHaveTextContent('2');
	expect(screen.getByText('This week', { selector: 'dt' }).nextElementSibling).toHaveTextContent(
		'35 min'
	);
});

test('the search finds names and notes', async () => {
	seed([
		entry({ id: 'a', label: 'Break' }),
		entry({ id: 'b', label: 'Call', notes: 'about pizza' })
	]);
	render(LogPanel);
	await user().type(screen.getByRole('searchbox', { name: 'Search the log' }), 'pizza');
	expect(names()).toEqual(['Call']);
	await user().clear(screen.getByRole('searchbox'));
	await user().type(screen.getByRole('searchbox'), 'nothing');
	expect(screen.getByText('No timers match these filters.')).toBeInTheDocument();
});

test('the status filter shows running and paused together', async () => {
	seed([
		entry({ id: 'a', label: 'Done' }),
		entry({
			id: 'b',
			label: 'Paused',
			status: 'paused',
			end: null,
			ran: null,
			pauseAt: dec(2, 9, 2)
		})
	]);
	render(LogPanel);
	await user().selectOptions(
		screen.getByRole('combobox', { name: 'Filter by status' }),
		'Running or paused'
	);
	expect(names()).toEqual(['Paused']);
});

test('picking categories filters the log, names the pick, and is saved', async () => {
	seed([
		entry({ id: 'a', label: 'B', cat: 'break' }),
		entry({ id: 'b', label: 'L', cat: 'lunch', start: dec(2, 10) })
	]);
	render(LogPanel);
	await user().click(button('Filter by category'));
	const menu = screen.getByRole('group', { name: 'Categories to show' });
	await user().click(within(menu).getByRole('checkbox', { name: 'Break' }));
	expect(names()).toEqual(['B']);
	expect(button('Filter by category')).toHaveTextContent('Break');
	expect(saved('ff.fcats')).toEqual(['break']);
	await user().click(within(menu).getByRole('checkbox', { name: 'Lunch' }));
	expect(button('Filter by category')).toHaveTextContent('2 categories');
	await user().keyboard('{Escape}');
	expect(screen.queryByRole('group', { name: 'Categories to show' })).toBeNull();
	await user().click(button('Filter by category'));
	await user().click(button('Show all'));
	expect(names()).toEqual(['L', 'B']);
	expect(saved('ff.fcats')).toEqual([]);
});

test('Archive all finished moves them to the Archive, where Restore brings one back', async () => {
	seed([
		entry({ id: 'a', label: 'Done' }),
		entry({ id: 'b', label: 'Live', status: 'running', end: null, ran: null })
	]);
	render(LogPanel);
	await user().click(button('Archive all finished'));
	expect(screen.getByText('Archived 1 timer.')).toBeInTheDocument();
	expect(names()).toEqual(['Live']);
	await user().click(button('Archive (1)'));
	expect(names()).toEqual(['Done']);
	await user().click(button('Restore'));
	expect(timerLog.get('a')).toMatchObject({ archived: false, restoredAt: NOW });
	expect(
		screen.getByText('The archive is empty. Archive finished timers from the log to tidy it up.')
	).toBeInTheDocument();
});

test('Delete all archived needs a second tap', async () => {
	seed([entry({ id: 'a', archived: true }), entry({ id: 'b' })]);
	render(LogPanel);
	await user().click(button('Archive (1)'));
	await user().click(button('Delete all archived'));
	expect(timerLog.entries).toHaveLength(2);
	await user().click(button('Tap again to delete'));
	expect(timerLog.entries.map((e) => e.id)).toEqual(['b']);
	expect(screen.getByText('Deleted 1 archived timer.')).toBeInTheDocument();
});

test('a single delete waits for the second tap, and forgets the first after 3 s', async () => {
	seed([entry({ id: 'a' })]);
	render(LogPanel);
	await user().click(button('Delete'));
	await vi.advanceTimersByTimeAsync(3000);
	await user().click(button('Delete'));
	await user().click(button('Tap again'));
	expect(timerLog.entries).toEqual([]);
	expect(screen.getByText('Deleted.')).toBeInTheDocument();
});

test('Copy as CSV shows the whole log in a read-only box', async () => {
	seed([entry({ id: 'a', label: 'Break' })]);
	render(LogPanel);
	await user().click(button('Copy as CSV'));
	const box = screen.getByRole('textbox', { name: 'Log as CSV' });
	expect(box).toHaveAttribute('readonly');
	expect((box as HTMLTextAreaElement).value).toMatch(/^name,category,source,status/);
	expect(screen.getByText('Select all and copy the text below.')).toBeInTheDocument();
	await user().click(button('Hide CSV'));
	expect(screen.queryByRole('textbox', { name: 'Log as CSV' })).toBeNull();
});

test('50 entries show at first, "Show more" adds the next', async () => {
	seed(Array.from({ length: 60 }, (_, i) => entry({ id: `e${i}`, start: dec(2, 0) + i * MIN })));
	render(LogPanel);
	expect(names()).toHaveLength(50);
	await user().click(button('Show more (10 left)'));
	expect(names()).toHaveLength(60);
	expect(screen.queryByRole('button', { name: /Show more/ })).toBeNull();
});

test('a new category renames the entry, Custom keeps its name', async () => {
	seed([entry({ id: 'a', label: 'Mine', cat: 'break' })]);
	const onedit = vi.fn();
	render(LogPanel, { onedit });
	await user().selectOptions(screen.getByRole('combobox', { name: 'Category for Mine' }), 'Lunch');
	expect(timerLog.get('a')).toMatchObject({ cat: 'lunch', label: 'Lunch' });
	expect(onedit).toHaveBeenCalledWith(expect.objectContaining({ id: 'a', cat: 'lunch' }));
	await user().selectOptions(
		screen.getByRole('combobox', { name: 'Category for Lunch' }),
		'Custom'
	);
	expect(timerLog.get('a')).toMatchObject({ cat: 'custom', label: 'Lunch' });
});

test('notes show only with Settings → Show notes, and save a moment after typing', async () => {
	seed([entry({ id: 'a', label: 'Call' })]);
	render(LogPanel);
	expect(screen.queryByRole('textbox', { name: 'Note for Call' })).toBeNull();
	logPrefs.setNotes(true);
	await vi.advanceTimersByTimeAsync(0);
	await user().type(screen.getByRole('textbox', { name: 'Note for Call' }), 'hi');
	expect(timerLog.get('a')?.notes).toBe('');
	await vi.advanceTimersByTimeAsync(400);
	expect(timerLog.get('a')?.notes).toBe('hi');
	expect(screen.getByText('Saved')).toBeInTheDocument();
});

test('Run again shows with a handler, which gets the entry', async () => {
	seed([entry({ id: 'a', label: 'Break' })]);
	const onrunagain = vi.fn();
	render(LogPanel, { onrunagain });
	await user().click(button('Run again'));
	expect(onrunagain).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
	expect(screen.getByText('Started Break again.')).toBeInTheDocument();
});

test('a running entry shows its estimated end when its timer knows it', () => {
	seed([
		entry({
			id: 'a',
			label: 'Go',
			status: 'running',
			start: dec(2, 11, 50),
			end: null,
			ran: null,
			dur: 15 * MIN
		})
	]);
	render(LogPanel, { endsAt: () => dec(2, 12, 5) });
	expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(/Running.*Est\. done/);
});

test('grouped by day: headers count each day, fold away and take a name', async () => {
	logPrefs.setGroupDay(true);
	seed([
		entry({ id: 'a', label: 'Old', start: dec(1, 9) }),
		entry({ id: 'b', label: 'New', start: dec(2, 9) })
	]);
	render(LogPanel);
	const today = screen.getAllByRole('button', { expanded: true })[0];
	expect(today).toHaveTextContent(/(December 2, 2026|2 December 2026).*1 timer · 5 min/);
	expect(screen.getAllByRole('listitem')[1]).not.toHaveTextContent('Today,');
	await user().click(today as HTMLElement);
	expect(names()).toEqual(['Old']);
	expect(saved('ff.collapsed')).toEqual({ 'Wed Dec 02 2026': true });
	await user().click(screen.getAllByRole('button', { name: 'Rename this day' })[0] as HTMLElement);
	await user().keyboard('Launch day{Enter}');
	expect(saved('ff.daynames')).toEqual({ 'Wed Dec 02 2026': 'Launch day' });
	expect(screen.getByText('Launch day')).toBeInTheDocument();
});

test("Escape leaves a day's name as it was", async () => {
	logPrefs.setGroupDay(true);
	seed([entry({ id: 'a' })]);
	render(LogPanel);
	await user().click(button('Rename this day'));
	await user().keyboard('Nope{Escape}');
	expect(saved('ff.daynames')).toBeNull();
});

const legend = (): string[] =>
	within(screen.getByRole('img', { name: 'Time by category' }).nextElementSibling as HTMLElement)
		.getAllByRole('listitem')
		.map((li) => li.textContent.replace(/\s+/g, ' ').trim());

test('the pie shows time per category with its share; its period is saved', async () => {
	seed([
		entry({ id: 'a', cat: 'break', ran: 15 * MIN }),
		entry({ id: 'b', cat: 'lunch', ran: 45 * MIN, start: dec(1, 12) })
	]);
	render(LogPanel);
	expect(legend()).toEqual([expect.stringMatching(/^Break 1× 15 min 100\s?%$/)]);
	await user().click(button('This week'));
	expect(saved('ff.pieRange')).toBe('week');
	expect(legend()).toEqual([
		expect.stringMatching(/^Lunch 1× 45 min 75\s?%$/),
		expect.stringMatching(/^Break 1× 15 min 25\s?%$/)
	]);
});

test('the bars show the last 7 or 30 days with a total and an average', async () => {
	seed([entry({ id: 'a', ran: 70 * MIN, start: dec(2, 9) })]);
	render(LogPanel);
	expect(screen.getByRole('img', { name: 'Time per day' })).toBeInTheDocument();
	expect(
		screen.getByText(/Total 1 h 10 min · average 10 min a day · 1 of 7 days with timers/)
	).toBeInTheDocument();
	await user().click(button('30 days'));
	expect(saved('ff.histRange')).toBe('30');
	expect(screen.getByText(/average 2 min a day · 1 of 30 days/)).toBeInTheDocument();
});

test('with no time the charts say so', async () => {
	render(LogPanel);
	expect(screen.getByText('No timed minutes today.')).toBeInTheDocument();
	await user().click(button('Lifetime'));
	expect(screen.getByText('No timed minutes yet.')).toBeInTheDocument();
	expect(screen.getByText('No timed minutes in the last 7 days.')).toBeInTheDocument();
});

test('the midnight hint counts down on the one clock', async () => {
	render(LogPanel);
	await vi.advanceTimersByTimeAsync(90 * MIN);
	expect(
		screen.getByText('Finished timers move to the Archive at midnight (in 10 h 30 min).')
	).toBeInTheDocument();
});

test('an alarm’s entry offers no Run again (its length is the wait to the alarm, not a timer)', () => {
	timerLog.start({ src: 'alarm', label: 'Wake up', cat: 'custom', dur: 3_600_000 });
	render(LogPanel, { props: { onrunagain: () => undefined } });
	expect(screen.getByText('Wake up')).toBeInTheDocument();
	expect(screen.queryByRole('button', { name: 'Run again' })).toBeNull();
});
