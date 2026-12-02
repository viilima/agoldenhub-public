import type * as Testing from '@testing-library/svelte';
import { screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// each test loads a fresh page (vi.resetModules), Svelte and Testing Library included, so they share one Svelte
let fireEvent: typeof Testing.fireEvent;
let unmount = (): void => undefined;

/** a fresh page, `agn.s` holding `saved`, with the Shape and Character cards on screen */
const show = async (saved: Record<string, unknown> = {}) => {
	localStorage.setItem('agn.s', JSON.stringify(saved));
	const testing = await import('@testing-library/svelte');
	fireEvent = testing.fireEvent;
	unmount = testing.cleanup;
	const state = await import('#lib/state/index.js');
	state.loadSaved();
	const { making } = await import('#lib/components/file/making.svelte.js');
	const { default: ShapeCard } = await import('#lib/components/sound/ShapeCard.svelte');
	testing.render(ShapeCard);
	return { ...state, making };
};

/** the desk speaker in use, its steepness held */
const DESK_STEEP_HELD = {
	spk: [{ id: 'desk', name: 'Desk', low_hz: 80 }],
	spkOn: 'desk',
	spkLock: { steep: true }
};

const button = (name: string) => screen.getByRole('button', { name });
const steepness = () => screen.getByRole('group', { name: 'Filter steepness' });

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});
afterEach(() => {
	unmount();
});

test('the Shape and Character sliders are there', async () => {
	await show();
	const names = [
		'Low cut',
		'High cut',
		'Bass',
		'Middle',
		'Middle at',
		'Middle width',
		'Treble',
		'Stereo width',
		'Space (room)',
		'Warmth',
		'Lo-fi: detail',
		'Lo-fi: rate',
		'Loudness in file'
	];
	for (const name of names) expect(screen.getByRole('slider', { name })).toBeInTheDocument();
});

test('a slider changes its setting', async () => {
	const { sound } = await show();
	await fireEvent.input(screen.getByRole('slider', { name: 'Treble' }), {
		target: { value: '4.5' }
	});
	expect(sound.params.treble).toBe(4.5);
	expect(screen.getByText('+4.5 dB')).toBeInTheDocument();
});

describe('steepness', () => {
	test('Steep is chosen at first; another choice changes it', async () => {
		const { sound } = await show();
		expect(button('Steep')).toHaveAttribute('aria-pressed', 'true');
		await fireEvent.click(button('Very steep'));
		expect(sound.params.steep).toBe(2);
		expect(button('Very steep')).toHaveAttribute('aria-pressed', 'true');
		expect(button('Steep')).toHaveAttribute('aria-pressed', 'false');
	});

	test('right-click locks it, and says so', async () => {
		const { sound, toast } = await show();
		await fireEvent.contextMenu(steepness());
		expect(sound.isLocked('steep')).toBe(true);
		expect(toast.message).toBe('Filter steepness locked');
	});

	test('a gentler steepness than safe is off while it is held for the speakers in use', async () => {
		await show(DESK_STEEP_HELD);
		expect(button('Gentle')).toBeDisabled();
		expect(button('Gentle')).toHaveAttribute(
			'title',
			'Locked: a low cut this gentle lets the rumble through to Desk'
		);
		expect(button('Steep')).toBeEnabled();
		expect(button('Very steep')).toBeEnabled();
	});

	test('with the low cut off, any steepness is allowed even while held', async () => {
		await show({ ...DESK_STEEP_HELD, p: { low: 10 } });
		expect(button('Gentle')).toBeEnabled();
	});

	test('not held: every steepness is allowed', async () => {
		await show({ ...DESK_STEEP_HELD, spkLock: {} });
		expect(button('Gentle')).toBeEnabled();
	});

	test('while the file is being made it can’t be changed', async () => {
		const { making } = await show();
		making.busy = true;
		await vi.waitFor(() => {
			expect(button('Gentle')).toBeDisabled();
		});
		expect(button('Very steep')).toBeDisabled();
	});
});
