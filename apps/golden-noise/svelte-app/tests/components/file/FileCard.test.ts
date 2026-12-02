import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { afterEach, beforeEach, expect, test } from 'vitest';
import FileCard from '#lib/components/file/FileCard.svelte';
import { making } from '#lib/components/file/making.svelte.js';
import { maxWavHours } from '#lib/components/file/model.js';
import { texts } from '#lib/components/file/texts.js';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import type { Speaker } from '#lib/components/speakers/saved.js';
import { hostInfo, prefs, sound, speakers } from '#lib/state/index.js';

const CREATE = 'Create the brown noise file';

/** the desktop app, answering `answer` and remembering the names of the calls */
function desktop(answer: unknown = {}): string[] {
	const names: string[] = [];
	window.HUBW = {
		call: (name) => {
			names.push(name);
			return Promise.resolve(answer);
		}
	};
	return names;
}

const lengths = () => within(screen.getByRole('group', { name: 'Length' }));
const types = () => within(screen.getByRole('group', { name: 'File type' }));
const pressed = (button: HTMLElement) => button.getAttribute('aria-pressed') === 'true';

const SPEAKER: Speaker = {
	id: 's1',
	name: 'Shelf speakers',
	kind: 'active',
	rms_w: 40,
	rms_each: 20,
	peak_w: null,
	low_hz: 60,
	high_hz: 20000,
	woofer_in: 4,
	tweeter_in: 1,
	ohms: null,
	ported: true,
	confidence: 'high',
	notes: '',
	sources: [],
	at: 0,
	manual: true,
	edited: false
};

beforeEach(() => {
	prefs.setHours(12);
	prefs.setFormat('mp3-128');
	sound.set({ ...DEFAULTS });
	speakers.list = [];
	speakers.inUseId = null;
	speakers.setSafeBass(false);
	hostInfo.receive({});
	making.busy = false;
	making.stopAsked = false;
	making.progress = 0;
	making.phase = null;
	making.outcome = { kind: 'none' };
});
afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('a length button chooses that length and shows it with the size', async () => {
	render(FileCard);
	await fireEvent.click(lengths().getByRole('button', { name: '8 h' }));
	expect([prefs.hours, screen.getByRole('heading', { name: /^Length/ }).textContent]).toEqual([
		8,
		'Length 8 h · about 461 MB'
	]);
});

test('the chosen length button is pressed', () => {
	prefs.setHours(10);
	render(FileCard);
	expect(pressed(lengths().getByRole('button', { name: '10 h' }))).toBe(true);
});

test('the Other field is empty while a length button is chosen', () => {
	render(FileCard);
	expect(screen.getByLabelText('Other:')).toHaveValue(null);
});

test('an Other length is kept, and no length button is pressed', async () => {
	render(FileCard);
	await fireEvent.change(screen.getByLabelText('Other:'), { target: { value: '2.5' } });
	expect([prefs.hours, lengths().getAllByRole('button').some(pressed)]).toEqual([2.5, false]);
});

test('an Other length under the shortest is ignored', async () => {
	render(FileCard);
	await fireEvent.change(screen.getByLabelText('Other:'), { target: { value: '0' } });
	expect(prefs.hours).toBe(12);
});

test('an Other length over the longest becomes the longest', async () => {
	render(FileCard);
	await fireEvent.change(screen.getByLabelText('Other:'), { target: { value: '100' } });
	expect(prefs.hours).toBe(48);
});

test('an Other length over the longest shows the longest, even when that is already the length', async () => {
	prefs.setHours(48);
	render(FileCard);
	await fireEvent.change(screen.getByLabelText('Other:'), { target: { value: '100' } });
	expect(screen.getByLabelText('Other:')).toHaveValue(48);
});

test('an ignored Other length goes back to the length in use', async () => {
	prefs.setHours(2.5);
	render(FileCard);
	await fireEvent.change(screen.getByLabelText('Other:'), { target: { value: '0.05' } });
	expect(screen.getByLabelText('Other:')).toHaveValue(2.5);
});

test('a length under an hour is shown in minutes', () => {
	prefs.setHours(0.5);
	render(FileCard);
	expect(screen.getByRole('heading', { name: /^Length/ })).toHaveTextContent('30 min');
});

test('a file type button chooses that type', async () => {
	render(FileCard);
	await fireEvent.click(types().getByRole('button', { name: 'WAV' }));
	expect([prefs.format, pressed(types().getByRole('button', { name: 'WAV' }))]).toEqual([
		'wav',
		true
	]);
});

test('MP3 says it plays nearly anywhere', () => {
	render(FileCard);
	expect(screen.getByText(texts.mp3Hint)).toBeInTheDocument();
});

test('high quality MP3 adds that the difference is hard to hear', () => {
	prefs.setFormat('mp3-192');
	render(FileCard);
	expect(screen.getByText(texts.mp3Hint + texts.mp3HighHint)).toBeInTheDocument();
});

test('WAV says it is very large and not played everywhere', () => {
	prefs.setFormat('wav');
	prefs.setHours(1);
	render(FileCard);
	expect(screen.getByText(texts.wavHint)).toBeInTheDocument();
});

test('a WAV over 4 GB is warned about, with the longest WAV there can be', () => {
	desktop();
	prefs.setFormat('wav');
	render(FileCard);
	expect(screen.getByText(texts.wavTooBig(maxWavHours()))).toBeInTheDocument();
});

test('a WAV over 4 GB cannot be created', () => {
	desktop();
	prefs.setFormat('wav');
	render(FileCard);
	expect(screen.getByRole('button', { name: CREATE })).toBeDisabled();
});

test('in a plain browser Create is off', () => {
	render(FileCard);
	expect(screen.getByRole('button', { name: CREATE })).toBeDisabled();
});

test('in a plain browser the card says making a file needs the app', () => {
	render(FileCard);
	expect(screen.getByText(texts.noHost)).toBeInTheDocument();
});

test('inside the app Create is on, with no explanation', () => {
	desktop();
	render(FileCard);
	expect([
		screen.getByRole('button', { name: CREATE }).hasAttribute('disabled'),
		screen.queryByText(texts.noHost)
	]).toEqual([false, null]);
});

test('Create names a custom sound "custom"', () => {
	sound.set({ bass: 3 });
	render(FileCard);
	expect(screen.getByRole('button', { name: 'Create the custom noise file' })).toBeInTheDocument();
});

test('Create starts the file in the app', async () => {
	const names = desktop({ cancelled: true });
	render(FileCard);
	await fireEvent.click(screen.getByRole('button', { name: CREATE }));
	expect(names).toEqual(['saveBegin']);
});

test('while the file is made, Create says Working… and is off', () => {
	making.busy = true;
	render(FileCard);
	expect(screen.getByRole('button', { name: 'Working…' })).toBeDisabled();
});

test('while the file is made, the lengths and types cannot be changed', () => {
	making.busy = true;
	render(FileCard);
	expect([
		lengths()
			.getAllByRole('button')
			.every((button) => button.hasAttribute('disabled')),
		types()
			.getAllByRole('button')
			.every((button) => button.hasAttribute('disabled')),
		screen.getByLabelText('Other:').hasAttribute('disabled')
	]).toEqual([true, true, true]);
});

test.each([
	[{ name: 'noise' } as const, 'Making the noise…'],
	[{ name: 'mp3', pct: 42 } as const, 'Turning it into MP3… 42%'],
	[{ name: 'pack' } as const, 'Packing…'],
	[{ name: 'writing', pct: 7 } as const, 'Writing the file… 7%']
])('while busy, the %o phase reads "%s"', (phase, sentence) => {
	making.busy = true;
	making.phase = phase;
	render(FileCard);
	expect(screen.getByRole('status')).toHaveTextContent(sentence);
});

test('Cancel shows only while a file is made', () => {
	render(FileCard);
	expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
});

test('Cancel asks the work to stop and the host to delete the file', async () => {
	const names = desktop();
	making.busy = true;
	render(FileCard);
	await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
	expect([making.stopAsked, names]).toEqual([true, ['saveCancel']]);
});

test('a finished file says where it is, how long and how big', () => {
	making.outcome = { kind: 'done', path: '/music/a.mp3', seconds: 3600, bytes: 57.6e6 };
	render(FileCard);
	expect(screen.getByRole('status')).toHaveTextContent(
		'Done: /music/a.mp3 (1 h, 58 MB). Set your speakers to repeat one track.'
	);
});

test('"Show it in its folder" is offered only when the host can show files', () => {
	making.outcome = { kind: 'done', path: '/music/a.mp3', seconds: 3600, bytes: 57.6e6 };
	render(FileCard);
	expect(screen.queryByRole('button', { name: 'Show it in its folder' })).toBeNull();
});

test('"Show it in its folder" asks the host to show the file', async () => {
	const names = desktop();
	hostInfo.receive({ version: '1.0.0', platform: 'linux', canShow: true });
	making.outcome = { kind: 'done', path: '/music/a.mp3', seconds: 3600, bytes: 57.6e6 };
	render(FileCard);
	await fireEvent.click(screen.getByRole('button', { name: 'Show it in its folder' }));
	expect(names).toEqual(['saveShow']);
});

test('a stopped file says nothing was saved', () => {
	making.outcome = { kind: 'stopped' };
	render(FileCard);
	expect(screen.getByRole('status')).toHaveTextContent('Stopped. Nothing was saved.');
});

test('a failed file explains its code', () => {
	making.outcome = { kind: 'failed', code: 'full' };
	render(FileCard);
	expect(screen.getByRole('alert')).toHaveTextContent('The drive is full. Nothing was saved.');
});

test.each(['Open this inside the aGoldenNoise app.', 'loop'])(
	'a failure with code "%s" says something went wrong',
	(code) => {
		making.outcome = { kind: 'failed', code };
		render(FileCard);
		expect(screen.getByRole('alert')).toHaveTextContent(
			'Something went wrong while making the file. Nothing was saved.'
		);
	}
);

test('the outcome follows the state as it changes', () => {
	render(FileCard);
	making.outcome = { kind: 'stopped' };
	flushSync();
	expect(screen.getByRole('status')).toHaveTextContent('Stopped.');
});

test('with "Keep the bass safe" and no speakers, it says the bass is cut below 40 Hz', () => {
	speakers.setSafeBass(true);
	render(FileCard);
	expect(screen.getByText(/the bass is cut below 40 Hz \(not 20 Hz\)/)).toBeInTheDocument();
});

test('a low cut of 15 Hz or less is called off in the bass line', () => {
	speakers.setSafeBass(true);
	sound.set({ low: 15 });
	render(FileCard);
	expect(screen.getByText(/the bass is cut below 40 Hz \(not off\)/)).toBeInTheDocument();
});

test('no bass line when the sound is already cut at 40 Hz or above', () => {
	speakers.setSafeBass(true);
	sound.set({ low: 40 });
	render(FileCard);
	expect(screen.queryByText(/the bass is cut/)).toBeNull();
});

test('no bass line when "Keep the bass safe" is off', () => {
	render(FileCard);
	expect(screen.queryByText(/the bass is cut/)).toBeNull();
});

test('no bass line when speakers are in use: their own limits apply', () => {
	speakers.setSafeBass(true);
	speakers.put(SPEAKER, true);
	render(FileCard);
	expect(screen.queryByText(/the bass is cut/)).toBeNull();
});
