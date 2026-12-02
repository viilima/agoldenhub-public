import type * as Testing from '@testing-library/svelte';
import { screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SLIDERS, type SliderDef } from '#lib/components/sound/presets.js';

// each test loads a fresh page (vi.resetModules), Svelte and Testing Library included, so they share one Svelte
let fireEvent: typeof Testing.fireEvent;
let unmount = (): void => undefined;

const [LOW, HIGH, BASS] = SLIDERS.shape;

/** a fresh page, `agn.s` holding `saved`, with the slider of `def` on screen */
const show = async (def: SliderDef | undefined, saved: Record<string, unknown> = {}) => {
	if (!def) throw new Error('no such slider');
	localStorage.setItem('agn.s', JSON.stringify(saved));
	const testing = await import('@testing-library/svelte');
	fireEvent = testing.fireEvent;
	unmount = testing.cleanup;
	const state = await import('#lib/state/index.js');
	state.loadSaved();
	const { default: ParamSlider } = await import('#lib/components/sound/ParamSlider.svelte');
	testing.render(ParamSlider, { def });
	return state;
};

/** a small desk speaker in use: safe from 80 Hz, bass at most +3 dB */
const desk = (held: Record<string, boolean> = {}) => ({
	spk: [{ id: 'desk', name: 'Desk', low_hz: 80, woofer_in: 3 }],
	spkOn: 'desk',
	spkLock: held
});

const slider = (name: string) => screen.getByRole('slider', { name });
/** the slider's row, which turns red with 🔒 (locked) or ⚠ (outside the safe range) */
const row = (name: string) => slider(name).parentElement;

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});
afterEach(() => {
	unmount();
});

test('shows the setting and its value in words', async () => {
	await show(BASS);
	expect(slider('Bass')).toHaveValue('0');
	expect(screen.getByText('0 dB')).toBeInTheDocument();
});

test('moving it changes the setting and the words', async () => {
	const { sound } = await show(BASS);
	await fireEvent.input(slider('Bass'), { target: { value: '3' } });
	expect(sound.params.bass).toBe(3);
	expect(screen.getByText('+3 dB')).toBeInTheDocument();
});

test('a Hz slider moves on a log scale, in whole hertz', async () => {
	const { sound } = await show(LOW);
	await fireEvent.input(slider('Low cut'), { target: { value: '500' } });
	expect(sound.params.low).toBe(141);
	expect(screen.getByText('141 Hz')).toBeInTheDocument();
});

test('a cut at its end reads Off', async () => {
	await show(HIGH);
	expect(screen.getByText('Off')).toBeInTheDocument();
});

test('moving a locked slider still changes it (the lock is for Randomize, Nudge and Reset)', async () => {
	const { sound } = await show(BASS, { locks: { bass: 1 } });
	await fireEvent.input(slider('Bass'), { target: { value: '-6' } });
	expect(sound.params.bass).toBe(-6);
});

describe('right-click', () => {
	test('locks the setting: the toast says so and the row shows it', async () => {
		const { sound, toast } = await show(BASS);
		await fireEvent.contextMenu(slider('Bass'));
		expect(sound.isLocked('bass')).toBe(true);
		expect(toast.message).toBe('Bass locked');
		expect(row('Bass')).toHaveClass('locked');
	});

	test('again unlocks it', async () => {
		const { sound, toast } = await show(BASS);
		await fireEvent.contextMenu(slider('Bass'));
		await fireEvent.contextMenu(slider('Bass'));
		expect(sound.isLocked('bass')).toBe(false);
		expect(toast.message).toBe('Bass unlocked');
		expect(row('Bass')).not.toHaveClass('locked');
	});

	test('the browser’s own menu doesn’t open', async () => {
		await show(BASS);
		const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
		slider('Bass').dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
	});
});

describe('with speakers in use', () => {
	test('outside the safe range the row warns', async () => {
		const { sound } = await show(LOW, desk());
		expect(sound.params.low).toBe(20);
		expect(row('Low cut')).toHaveClass('warn');
	});

	test('inside it, it doesn’t', async () => {
		await show(LOW, { ...desk(), p: { low: 100 } });
		expect(row('Low cut')).not.toHaveClass('warn');
	});

	test('the tooltip says what is safe and whether it is held there', async () => {
		await show(LOW, desk());
		expect(row('Low cut')).toHaveAttribute(
			'title',
			'Removes the deepest rumble below this.\nSafe for Desk: 80 Hz or higher (not locked).'
		);
	});

	test('a held setting can’t be moved past the safe line', async () => {
		const { sound } = await show(BASS, desk({ bass: true }));
		await fireEvent.input(slider('Bass'), { target: { value: '12' } });
		expect(sound.params.bass).toBe(3);
		expect(row('Bass')).toHaveAttribute('title', 'Safe for Desk: +3 dB at most (locked there).');
	});

	test('the thumb of a setting held at the safe line goes back to it', async () => {
		await show(BASS, { ...desk({ bass: true }), p: { bass: 3 } });
		await fireEvent.input(slider('Bass'), { target: { value: '12' } });
		expect(slider('Bass')).toHaveValue('3');
	});

	test('a setting the speakers don’t limit has no safe line', async () => {
		await show(SLIDERS.shape[3], desk());
		expect(row('Middle')).not.toHaveAttribute('title');
	});
});

test('a slider is off while the file is being made', async () => {
	await show(BASS);
	const { making } = await import('#lib/components/file/making.svelte.js');
	making.busy = true;
	const { tick } = await import('svelte');
	await tick();
	expect(slider('Bass')).toBeDisabled();
});
