import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Speaker } from '#lib/components/speakers/saved.js';

// one pair of speakers, with fresh state for each test. Svelte and Testing Library are loaded fresh too, so the
// component and its renderer share one Svelte.
const testing = async () => await import('@testing-library/svelte');
let tl: Awaited<ReturnType<typeof testing>>;

const speaker = (id: string, specs: Partial<Speaker> = {}): Speaker => ({
	id,
	name: `Speaker ${id}`,
	kind: null,
	rms_w: null,
	rms_each: null,
	peak_w: null,
	low_hz: null,
	high_hz: null,
	woofer_in: null,
	tweeter_in: null,
	ohms: null,
	ported: false,
	confidence: null,
	notes: '',
	sources: [],
	at: 0,
	manual: false,
	edited: false,
	...specs
});
/** `one` shown, with `others` also in the list; `inUse` the id of the speakers in use */
const show = async (one: Speaker, { inUse = one.id, others = [] as Speaker[] } = {}) => {
	localStorage.setItem('agn.s', JSON.stringify({ spk: [one, ...others], spkOn: inUse }));
	const { speakers } = await import('#lib/state/index.js');
	const { lookup } = await import('#lib/components/speakers/lookup.svelte.js');
	const { default: SpeakerItem } = await import('#lib/components/speakers/SpeakerItem.svelte');
	speakers.load();
	tl.render(SpeakerItem, { props: { speaker: one } });
	return { speakers, lookup };
};
const text = (): string => document.body.textContent;

beforeEach(async () => {
	localStorage.clear();
	vi.resetModules();
	tl = await testing();
});
afterEach(() => {
	tl.cleanup();
	localStorage.removeItem('ag-lang');
});

test('shows what is known about the speakers', async () => {
	await show(
		speaker('a', {
			kind: 'active',
			rms_w: 40,
			rms_each: 20,
			low_hz: 55,
			high_hz: 20000,
			woofer_in: 4,
			tweeter_in: 1,
			ohms: 4
		})
	);
	expect(text()).toContain(
		'Powered (amplifier built in) · 40 W RMS (20 W each) · 55 Hz – 20 kHz · 4" woofer · 1" tweeter · 4 Ω'
	);
});

test('in French, the units’ words are French too', async () => {
	localStorage.setItem('ag-lang', 'fr');
	await show(speaker('a', { rms_w: 40, rms_each: 20, woofer_in: 4, tweeter_in: 1 }));
	expect(text()).toContain('40 W RMS (20 W chacune) · woofer de 4" · tweeter de 1"');
});

test('without any specs, says to type them', async () => {
	await show(speaker('a'));
	expect(tl.screen.getByText('No specs yet: type them with Edit specs.')).toBeInTheDocument();
});

test('shows how sure the lookup was, and its notes', async () => {
	await show(speaker('a', { confidence: 'medium', notes: 'Two shops disagree on the power.' }));
	expect(tl.screen.getByText('medium confidence')).toBeInTheDocument();
	expect(tl.screen.getByText('Two shops disagree on the power.')).toBeInTheDocument();
});

test('the low cut comes from the stated lowest note', async () => {
	await show(speaker('a', { low_hz: 45, woofer_in: 4 }));
	expect(tl.screen.getByText('Low cut: 45 Hz or higher')).toBeInTheDocument();
	expect(text()).toContain('its lowest note is 45 Hz');
});

test('without a lowest note, the low cut comes from the woofer size', async () => {
	await show(speaker('a', { woofer_in: 5 }));
	expect(tl.screen.getByText('Low cut: 60 Hz or higher')).toBeInTheDocument();
	expect(text()).toContain('a 5" woofer plays down to about 60 Hz');
});

test('with neither, the low cut is the one typical for small speakers', async () => {
	await show(speaker('a'));
	expect(tl.screen.getByText('Low cut: 60 Hz or higher')).toBeInTheDocument();
	expect(text()).toContain('typical for small speakers');
});

test('the bass allowed grows with the woofer', async () => {
	await show(speaker('a', { woofer_in: 8 }));
	expect(
		tl.screen.getByText('Bass: +9 dB at most · Treble: +6 dB at most · Warmth: 50% at most')
	).toBeInTheDocument();
});

test('the high cut advice shows only when the speakers stop below 19.5 kHz', async () => {
	await show(speaker('a', { high_hz: 18000 }));
	expect(text()).toContain('High cut: anything above 18 kHz is beyond what they play');
});

test('no high cut advice for speakers that play to the top', async () => {
	await show(speaker('a', { high_hz: 20000 }));
	expect(text()).not.toContain('High cut:');
});

test('a power rating gives the watts to stay around: a quarter of each speaker’s', async () => {
	await show(speaker('a', { rms_w: 40 }));
	expect(text()).toContain('keep it around 5 W per speaker');
});

test('"Use these" shows on speakers not in use, and puts them in use', async () => {
	const { speakers } = await show(speaker('b'), { inUse: 'a', others: [speaker('a')] });
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Use these' }));
	expect(speakers.inUseId).toBe('b');
});

test('speakers in use have no "Use these"', async () => {
	await show(speaker('a'));
	expect(tl.screen.queryByRole('button', { name: 'Use these' })).not.toBeInTheDocument();
});

test('Edit specs opens the spec fields, filled with what is known, and closes them again', async () => {
	await show(speaker('a', { low_hz: 45 }));
	const edit = tl.screen.getByRole('button', { name: 'Edit specs' });
	await tl.fireEvent.click(edit);
	expect(edit).toHaveAttribute('aria-pressed', 'true');
	expect(tl.screen.getByRole('spinbutton', { name: 'Lowest note (Hz)' })).toHaveValue(45);
	expect(tl.screen.getByRole('spinbutton', { name: 'Woofer size (inches)' })).toHaveValue(null);
	await tl.fireEvent.click(edit);
	expect(tl.screen.queryByRole('spinbutton')).not.toBeInTheDocument();
});

test('a spec typed in is saved, marking the speakers edited', async () => {
	const { speakers } = await show(speaker('a'));
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Edit specs' }));
	await tl.fireEvent.change(tl.screen.getByRole('spinbutton', { name: 'Woofer size (inches)' }), {
		target: { value: '6.5' }
	});
	expect(speakers.list[0]).toMatchObject({ woofer_in: 6.5, edited: true });
});

test('looked-up speakers can be looked up again', async () => {
	await show(speaker('a'));
	expect(tl.screen.getByRole('button', { name: 'Look up again' })).toBeInTheDocument();
});

test('speakers added by hand can’t be looked up again', async () => {
	await show(speaker('a', { manual: true }));
	expect(tl.screen.queryByRole('button', { name: 'Look up again' })).not.toBeInTheDocument();
});

test('Remove takes the speakers out of the list', async () => {
	const { speakers } = await show(speaker('a'));
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Remove' }));
	expect(speakers.list).toEqual([]);
});

test('shows the sites the specs came from', async () => {
	await show(
		speaker('a', {
			sources: ['https://www.example.com/ds19?ref=1', 'http://shop.test/item/9']
		})
	);
	expect(text()).toContain('From: example.com, shop.test');
});
