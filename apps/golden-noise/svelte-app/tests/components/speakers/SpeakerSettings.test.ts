import { isRecord } from '@agoldenhub/types';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LIMITED_KEYS } from '#lib/components/speakers/presets.js';
import type { Speaker } from '#lib/components/speakers/saved.js';

// Settings → Speakers and Claude, with fresh state for each test. Svelte and Testing Library are loaded fresh too, so
// the cards and their renderer share one Svelte.
const testing = async () => await import('@testing-library/svelte');
let tl: Awaited<ReturnType<typeof testing>>;

const speaker: Speaker = {
	id: 'a',
	name: 'Shelf pair',
	kind: null,
	rms_w: null,
	rms_each: null,
	peak_w: null,
	low_hz: null,
	high_hz: null,
	woofer_in: 4,
	tweeter_in: null,
	ohms: null,
	ported: false,
	confidence: null,
	notes: '',
	sources: [],
	at: 0,
	manual: true,
	edited: false
};
const show = async (stored: Record<string, unknown> = {}) => {
	localStorage.setItem('agn.s', JSON.stringify(stored));
	const { speakers, flush } = await import('#lib/state/index.js');
	const { default: SpeakerSettings } =
		await import('#lib/components/speakers/SpeakerSettings.svelte');
	speakers.load();
	tl.render(SpeakerSettings);
	return { speakers, flush };
};
const withSpeakersInUse = { spk: [speaker], spkOn: 'a' };
const saved = (): Record<string, unknown> => {
	const value: unknown = JSON.parse(localStorage.getItem('agn.s') ?? '{}');
	return isRecord(value) ? value : {};
};
const SAFE_BASS = 'Keep the bass safe when no speakers are added (cuts below 40 Hz)';
const KEEP_SAFE = "Keep Randomize and Nudge inside what's safe for the speakers in use";
const HOLD_NAMES = [
	'Low cut',
	'Filter steepness',
	'Colour',
	'Bass',
	'Treble',
	'Warmth',
	'Loudness in file'
];

beforeEach(async () => {
	localStorage.clear();
	vi.resetModules();
	tl = await testing();
});
afterEach(() => {
	tl.cleanup();
});

test('everything starts off', async () => {
	await show();
	expect(tl.screen.getByRole('checkbox', { name: SAFE_BASS })).not.toBeChecked();
	expect(tl.screen.getByRole('checkbox', { name: KEEP_SAFE })).not.toBeChecked();
});

test('"Keep the bass safe" switches on and is saved as safeBass', async () => {
	const { speakers, flush } = await show();
	await tl.fireEvent.click(tl.screen.getByRole('checkbox', { name: SAFE_BASS }));
	flush();
	expect(speakers.safeBass).toBe(true);
	expect(saved().safeBass).toBe(true);
});

test('"Keep Randomize and Nudge inside what’s safe" switches on and is saved as spkKeep', async () => {
	const { speakers, flush } = await show();
	await tl.fireEvent.click(tl.screen.getByRole('checkbox', { name: KEEP_SAFE }));
	flush();
	expect(speakers.keepSafe).toBe(true);
	expect(saved().spkKeep).toBe(true);
});

test('the switches show what is saved', async () => {
	await show({ safeBass: true, spkKeep: true });
	expect(tl.screen.getByRole('checkbox', { name: SAFE_BASS })).toBeChecked();
	expect(tl.screen.getByRole('checkbox', { name: KEEP_SAFE })).toBeChecked();
});

test('the holds show only while speakers are in use', async () => {
	await show();
	expect(tl.screen.queryByRole('checkbox', { name: 'Bass' })).not.toBeInTheDocument();
	expect(tl.screen.queryByRole('button', { name: 'Lock all' })).not.toBeInTheDocument();
});

test('with speakers in use, every limited setting has a hold', async () => {
	await show(withSpeakersInUse);
	for (const name of HOLD_NAMES)
		expect(tl.screen.getByRole('checkbox', { name })).toBeInTheDocument();
});

test('ticking a hold locks that setting', async () => {
	const { speakers } = await show(withSpeakersInUse);
	await tl.fireEvent.click(tl.screen.getByRole('checkbox', { name: 'Treble' }));
	expect(speakers.holds.treble).toBe(true);
	expect(speakers.holds.bass).toBe(false);
});

test('Lock all ticks every hold', async () => {
	const { speakers } = await show(withSpeakersInUse);
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Lock all' }));
	expect(LIMITED_KEYS.every((key) => speakers.holds[key])).toBe(true);
	for (const name of HOLD_NAMES) expect(tl.screen.getByRole('checkbox', { name })).toBeChecked();
});

test('Unlock all unticks every hold', async () => {
	await show({ ...withSpeakersInUse, spkLock: { low: true, bass: true } });
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Unlock all' }));
	for (const name of HOLD_NAMES)
		expect(tl.screen.getByRole('checkbox', { name })).not.toBeChecked();
});

test('the model select shows the saved model and saves a new one as spkModel', async () => {
	const { speakers, flush } = await show({ spkModel: 'claude-sonnet-5-5' });
	const select = tl.screen.getByRole('combobox', { name: 'Model' });
	expect(select).toHaveValue('claude-sonnet-5-5');
	await tl.fireEvent.change(select, { target: { value: 'claude-opus-5-5' } });
	flush();
	expect(speakers.model).toBe('claude-opus-5-5');
	expect(saved().spkModel).toBe('claude-opus-5-5');
});

test('the Claude card is there, with the key field', async () => {
	await show();
	expect(tl.screen.getByText('Claude')).toBeInTheDocument();
	expect(tl.screen.getByPlaceholderText('Claude API key (sk-ant-…)')).toBeInTheDocument();
});

test('inside the start setup, the cards leave their headings out', async () => {
	localStorage.setItem('agn.s', '{}');
	const { default: SpeakerSettings } =
		await import('#lib/components/speakers/SpeakerSettings.svelte');
	tl.render(SpeakerSettings, { props: { heading: false } });
	expect(tl.screen.queryByText('Speakers')).not.toBeInTheDocument();
	expect(tl.screen.queryByText('Claude')).not.toBeInTheDocument();
});

test('in French, the Claude card is in French too', async () => {
	document.documentElement.lang = 'fr';
	localStorage.setItem('ag-lang', 'fr');
	try {
		await show();
		expect(tl.screen.getByPlaceholderText("Clé d'API Claude (sk-ant-…)")).toBeInTheDocument();
	} finally {
		document.documentElement.lang = '';
		localStorage.removeItem('ag-lang');
	}
});
