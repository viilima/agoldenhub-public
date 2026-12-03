import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SettingsPage } from '#lib/components/settings/index.js';
import { alarmSounds, MAX_SOUNDS, timesUp } from '#lib/components/timesup/index.js';
import { fakeAudio } from '../timesup/fakes.js';
import { memory } from './memory.js';

const file = (name: string, size = 3): File =>
	new File([new Uint8Array(size)], name, { type: 'audio/mpeg' });
const sound = (id: string) => ({ id, name: `${id}.mp3`, data: `data:audio/mpeg;base64,${id}` });

const button = (name: string): HTMLElement => screen.getByRole('button', { name });
const names = (): string[] =>
	within(screen.getByRole('list', { name: 'Alarm sounds, in play order' }))
		.getAllByRole('listitem')
		.map((item) => item.querySelector('.name')?.textContent ?? '');

async function pick(...files: File[]): Promise<void> {
	await userEvent.upload(screen.getByLabelText('Add sounds'), files);
}

/** the page with these sounds already added */
async function show(list: unknown = null): Promise<ReturnType<typeof memory>> {
	const store = memory(list);
	await alarmSounds.load(store);
	render(SettingsPage);
	return store;
}

beforeEach(async () => {
	localStorage.clear();
	await alarmSounds.load(memory());
	alarmSounds.setOrder('order');
	localStorage.clear();
});
afterEach(() => {
	timesUp.dismiss();
	if (timesUp.testing) timesUp.test();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

test('with no sounds the beeps ring: no list, no order', async () => {
	await show();
	expect(screen.getByText('Beeps (built in)')).toBeInTheDocument();
	expect(screen.queryByRole('list')).toBeNull();
	expect(screen.queryByRole('group', { name: 'Play them' })).toBeNull();
	expect(button('Add sounds')).toBeEnabled();
});

test('Add sounds waits until the saved list has been read', () => {
	const unread = vi.spyOn(alarmSounds, 'ready', 'get');
	unread.mockReturnValue(false);
	render(SettingsPage);
	expect(button('Add sounds')).toBeDisabled();
});

test('one added sound shows on its own, with no order to choose', async () => {
	await show();
	await pick(file('bell.mp3'));
	expect(await screen.findByText('bell.mp3')).toBeInTheDocument();
	expect(screen.queryByText('Beeps (built in)')).toBeNull();
	expect(screen.queryByText('rings next')).toBeNull();
	expect(screen.queryByRole('button', { name: /^Earlier in the list/ })).toBeNull();
	expect(screen.queryByRole('group', { name: 'Play them' })).toBeNull();
});

test('several files at once: listed in play order, the first rings next, the order can be chosen', async () => {
	await show();
	await pick(file('a.mp3'), file('b.mp3'), file('c.mp3'));
	expect(await screen.findByText('c.mp3')).toBeInTheDocument();
	expect(names()).toEqual(['a.mp3', 'b.mp3', 'c.mp3']);
	const first = screen.getAllByRole('listitem')[0];
	expect(first).toHaveTextContent('1.');
	expect(first).toHaveTextContent('rings next');
	expect(button('Ring this one next: a.mp3')).toBeDisabled();
	expect(screen.getByText(/Each time an alarm rings it uses the next sound/)).toBeInTheDocument();
	expect(button('In order')).toHaveAttribute('aria-pressed', 'true');
});

test('the order: In random order is chosen and saved', async () => {
	await show([sound('a'), sound('b')]);
	await userEvent.click(button('In random order'));
	expect(alarmSounds.order).toBe('random');
	expect(localStorage.getItem('ff.asorder')).toBe('"random"');
	expect(button('In random order')).toHaveAttribute('aria-pressed', 'true');
});

test('move up and down change the play order; the ends cannot go further', async () => {
	const store = await show([sound('a'), sound('b'), sound('c')]);
	expect(button('Earlier in the list: a.mp3')).toBeDisabled();
	expect(button('Later in the list: c.mp3')).toBeDisabled();
	await userEvent.click(button('Later in the list: a.mp3'));
	expect(names()).toEqual(['b.mp3', 'a.mp3', 'c.mp3']);
	await userEvent.click(button('Earlier in the list: c.mp3'));
	expect(names()).toEqual(['b.mp3', 'c.mp3', 'a.mp3']);
	expect(store.saved.at(-1)).toEqual([sound('b'), sound('c'), sound('a')]);
});

test('Next makes a sound the one that rings next', async () => {
	await show([sound('a'), sound('b')]);
	await userEvent.click(button('Ring this one next: b.mp3'));
	expect(alarmSounds.next).toBe('b');
	expect(alarmSounds.current()).toBe(sound('b').data);
	expect(screen.getAllByRole('listitem')[1]).toHaveTextContent('rings next');
});

test('removing sounds: the last one gone brings the beeps back', async () => {
	await show([sound('a'), sound('b')]);
	await userEvent.click(button('Remove this sound: a.mp3'));
	expect(names()).toEqual(['b.mp3']);
	expect(screen.queryByRole('group', { name: 'Play them' })).toBeNull();
	await userEvent.click(button('Remove this sound: b.mp3'));
	expect(screen.queryByRole('list')).toBeNull();
	expect(screen.getByText('Beeps (built in)')).toBeInTheDocument();
	expect(alarmSounds.current()).toBeNull();
});

test('a file over 3 MB is not added, and says why', async () => {
	await show();
	await pick(file('long.mp3', 3 * 1024 * 1024 + 1), file('short.mp3'));
	expect(
		await screen.findByText('Not added: long.mp3 (over 3 MB: pick a shorter clip, it loops).')
	).toBeInTheDocument();
	expect(names()).toEqual(['short.mp3']);
});

test('a full list: Add sounds is off and says the limit', async () => {
	await show(Array.from({ length: MAX_SOUNDS }, (_, i) => sound(`s${i}`)));
	expect(button('Add sounds')).toBeDisabled();
	expect(button('Add sounds')).toHaveAttribute('title', 'Up to 10 sounds');
	await pick(file('more.mp3'));
	expect(await screen.findByText('Not added: more.mp3 (up to 10 sounds).')).toBeInTheDocument();
});

test('▶ Test plays the alarm, and ■ Stop stops it', async () => {
	fakeAudio();
	await show();
	await userEvent.click(button('▶ Test'));
	expect(timesUp.testing).toBe(true);
	await userEvent.click(button('■ Stop'));
	expect(timesUp.testing).toBe(false);
	expect(button('▶ Test')).toBeInTheDocument();
});
