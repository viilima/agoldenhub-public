import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Speaker } from '#lib/components/speakers/saved.js';

// the card shows singletons (the speakers, the sound, the lookup): each test loads fresh ones and the card with them.
// Svelte and Testing Library are loaded fresh too, so the card and its renderer share one Svelte.
const testing = async () => await import('@testing-library/svelte');
let tl: Awaited<ReturnType<typeof testing>>;

const show = async (list: Speaker[] = [], inUse: string | null = null) => {
	localStorage.setItem('agn.s', JSON.stringify({ spk: list, spkOn: inUse }));
	const { sound, speakers, toast } = await import('#lib/state/index.js');
	const { lookup } = await import('#lib/components/speakers/lookup.svelte.js');
	const { default: SpeakersCard } = await import('#lib/components/speakers/SpeakersCard.svelte');
	sound.load();
	speakers.load();
	tl.render(SpeakersCard);
	return { sound, speakers, toast, lookup };
};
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
	at: 1,
	manual: false,
	edited: false,
	...specs
});
const warning = (): HTMLElement | null => tl.screen.queryByText(/^⚠ Outside what's safe/);

beforeEach(async () => {
	localStorage.clear();
	vi.resetModules();
	tl = await testing();
});
afterEach(() => {
	tl.cleanup();
});

test('lists the speakers and marks the ones in use', async () => {
	await show([speaker('a'), speaker('b')], 'b');
	expect(tl.screen.getByText('Speaker a')).toBeInTheDocument();
	expect(tl.screen.getByText('Speaker b · in use')).toBeInTheDocument();
});

test('warns when the sound is outside what’s safe for the speakers in use, naming what', async () => {
	const { sound } = await show([speaker('a', { woofer_in: 4 })], 'a');
	sound.set({ bass: 12 });
	await tl.waitFor(() => {
		expect(warning()).toHaveTextContent(
			"⚠ Outside what's safe for Speaker a over many hours: Low cut, Bass."
		);
	});
});

test('Make it safe brings the sound inside and the warning goes', async () => {
	const { sound, toast } = await show([speaker('a', { woofer_in: 4 })], 'a');
	sound.set({ bass: 12 });
	await tl.fireEvent.click(await tl.screen.findByRole('button', { name: 'Make it safe' }));
	expect(sound.params).toMatchObject({ low: 70, bass: 3 });
	expect(warning()).not.toBeInTheDocument();
	expect(toast.message).toBe('Brought inside the safe range');
});

test('no warning without speakers in use', async () => {
	await show();
	expect(warning()).not.toBeInTheDocument();
});

test('no warning while the sound is inside what’s safe', async () => {
	const { sound } = await show([speaker('a', { low_hz: 40 })], 'a');
	sound.set({ low: 40 });
	await tl.waitFor(() => {
		expect(warning()).not.toBeInTheDocument();
	});
});

test('Add by hand adds the typed name and opens its specs', async () => {
	await show();
	const field = tl.screen.getByRole('textbox', { name: 'Brand and model, e.g. MEVOSTO DS19' });
	await tl.fireEvent.input(field, { target: { value: 'Shelf pair' } });
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Add by hand' }));
	expect(tl.screen.getByText('Shelf pair · in use')).toBeInTheDocument();
	expect(tl.screen.getByRole('spinbutton', { name: 'Lowest note (Hz)' })).toBeInTheDocument();
	expect(field).toHaveValue('');
});

test('Add by hand with nothing typed asks for the name', async () => {
	await show();
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Add by hand' }));
	expect(tl.screen.getByRole('status')).toHaveTextContent('Type the brand and model first.');
});

test('Enter in the name field looks the speakers up (here: asks for the key first)', async () => {
	await show();
	const field = tl.screen.getByRole('textbox', { name: 'Brand and model, e.g. MEVOSTO DS19' });
	await tl.fireEvent.input(field, { target: { value: 'MEVOSTO DS19' } });
	await tl.fireEvent.keyDown(field, { key: 'Enter' });
	expect(await tl.screen.findByRole('status')).toHaveTextContent(
		'Add your Claude API key in the Settings tab first (or use Add by hand).'
	);
});

test('Look up specs is greyed out while a lookup is running', async () => {
	const { lookup } = await show();
	lookup.busy = true;
	await tl.waitFor(() => {
		expect(tl.screen.getByRole('button', { name: 'Look up specs' })).toBeDisabled();
	});
});
