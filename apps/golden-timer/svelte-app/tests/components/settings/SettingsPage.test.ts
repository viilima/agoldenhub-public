import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { randomTimer } from '#lib/components/random/index.js';
import { SettingsPage } from '#lib/components/settings/index.js';
import { alarmSounds, keepAwake, timesUp } from '#lib/components/timesup/index.js';
import { logPrefs, textSize, theme } from '#lib/state/index.js';
import { memory } from './memory.js';

// components share the page's one Svelte, so the state modules are reset rather than loaded fresh
async function reset(): Promise<void> {
	localStorage.clear();
	randomTimer.setHide(false);
	randomTimer.setRepeat(false);
	randomTimer.setAuto(false);
	timesUp.setFlash(false);
	timesUp.setVolume(100);
	keepAwake.setEnabled(false);
	logPrefs.setGroupDay(false);
	logPrefs.setNotes(false);
	theme.set('dark');
	textSize.reset();
	localStorage.clear();
	await alarmSounds.load(memory());
}

const saved = (key: string): unknown => JSON.parse(localStorage.getItem(key) ?? 'null');
const box = (name: string): HTMLInputElement => screen.getByRole('checkbox', { name });

beforeEach(reset);
afterEach(reset);

test('the cards show in order: random timer, time is up, while a timer runs, log, display, start setup, aGoldenHub', () => {
	const { container } = render(SettingsPage);
	const headings = [...container.querySelectorAll('.sec')].map((each) => each.textContent);
	expect(headings).toEqual([
		'Random timer',
		"When time's up",
		'While a timer runs',
		'Log',
		'Display',
		'Start setup',
		'aGoldenHub'
	]);
});

test('every switch is off when nothing is saved, and each row has its hint', () => {
	render(SettingsPage);
	for (const each of screen.getAllByRole('checkbox')) expect(each).not.toBeChecked();
	// 7 of the page's own, and Show the aGoldenHub bar
	expect(screen.getAllByRole('checkbox')).toHaveLength(8);
	expect(screen.getByText('The random timer and countdowns show ??:??.')).toBeInTheDocument();
	expect(
		screen.getByText(
			'The note boxes on timers, in the log and when making a custom timer. Hiding them keeps your notes.'
		)
	).toBeInTheDocument();
});

/** each switch: its name, the state it shows, and what it saved */
const SWITCHES = [
	{
		name: 'Keep the time secret',
		turnOn: () => {
			randomTimer.setHide(true);
		},
		value: () => randomTimer.hide,
		stored: () => (saved('ff.timer3') as { hide?: unknown } | null)?.hide
	},
	{
		name: 'Auto-repeat the random timer',
		turnOn: () => {
			randomTimer.setRepeat(true);
		},
		value: () => randomTimer.range.repeat,
		stored: () => (saved('ff.timer3') as { repeat?: unknown } | null)?.repeat
	},
	{
		name: 'Start the random timer automatically when I win the coin flip or dice roll',
		turnOn: () => {
			randomTimer.setAuto(true);
		},
		value: () => randomTimer.auto,
		stored: () => saved('ff.auto')
	},
	{
		name: "Flash the whole screen when time's up",
		turnOn: () => {
			timesUp.setFlash(true);
		},
		value: () => timesUp.flash,
		stored: () => saved('ff.flash')
	},
	{
		name: 'Keep the screen awake while a timer runs',
		turnOn: () => {
			keepAwake.setEnabled(true);
		},
		value: () => keepAwake.enabled,
		stored: () => saved('ff.awake')
	},
	{
		name: 'Group the log by day',
		turnOn: () => {
			logPrefs.setGroupDay(true);
		},
		value: () => logPrefs.groupDay,
		stored: () => saved('ff.groupDay')
	},
	{
		name: 'Show notes',
		turnOn: () => {
			logPrefs.setNotes(true);
		},
		value: () => logPrefs.notes,
		stored: () => saved('ff.notes')
	}
];

test.each(SWITCHES)('"$name" shows the saved value', ({ name, turnOn }) => {
	turnOn();
	render(SettingsPage);
	expect(box(name)).toBeChecked();
});

test.each(SWITCHES)('"$name" turns on and off, and is saved', async ({ name, value, stored }) => {
	render(SettingsPage);
	await userEvent.click(box(name));
	expect(value()).toBe(true);
	expect(stored()).toBe(true);
	expect(box(name)).toBeChecked();
	await userEvent.click(box(name));
	expect(value()).toBe(false);
	expect(stored()).toBe(false);
	expect(box(name)).not.toBeChecked();
});

test('the alarm volume shows the saved value and a slide changes it at once', async () => {
	timesUp.setVolume(60);
	render(SettingsPage);
	const slider = screen.getByRole('slider', { name: 'Alarm volume' });
	expect(slider).toHaveValue('60');
	expect(slider).toHaveAttribute('min', '5');
	expect(slider).toHaveAttribute('max', '100');
	expect(slider).toHaveAttribute('step', '5');
	expect(screen.getByText('60%')).toBeInTheDocument();
	await fireEvent.input(slider, { target: { value: '35' } });
	expect(timesUp.volume).toBe(35);
	expect(saved('ff.avol')).toBe(35);
	expect(screen.getByText('35%')).toBeInTheDocument();
});

test('the theme buttons show the theme in use and switch it', async () => {
	render(SettingsPage);
	const themes = screen.getByRole('group', { name: 'Theme' });
	expect(themes).toHaveTextContent('DarkLightAMOLED');
	expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
	await userEvent.click(screen.getByRole('button', { name: 'AMOLED' }));
	expect(theme.current).toBe('amoled');
	expect(localStorage.getItem('agolden-theme')).toBe('amoled');
	expect(document.documentElement).toHaveAttribute('data-agtheme', 'amoled');
	expect(screen.getByRole('button', { name: 'AMOLED' })).toHaveAttribute('aria-pressed', 'true');
	expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'false');
});

test('the text size buttons change the size, and a click on it goes back to 100%', async () => {
	render(SettingsPage);
	const size = screen.getByTitle('Back to 100%');
	expect(size).toHaveTextContent('100%');
	await userEvent.click(screen.getByRole('button', { name: 'Bigger text' }));
	expect(textSize.percent).toBe('110%');
	expect(size).toHaveTextContent('110%');
	await userEvent.click(screen.getByRole('button', { name: 'Smaller text' }));
	await userEvent.click(screen.getByRole('button', { name: 'Smaller text' }));
	expect(size).toHaveTextContent('90%');
	await userEvent.click(size);
	expect(textSize.percent).toBe('100%');
	expect(size).toHaveTextContent('100%');
});
