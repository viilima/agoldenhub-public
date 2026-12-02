import type * as Testing from '@testing-library/svelte';
import { screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULTS, GREY } from '#lib/components/sound/presets.js';
import { xorshift } from '#lib/engine/render.js';

// each test loads a fresh page (vi.resetModules), Svelte and Testing Library included, so they share one Svelte
let fireEvent: typeof Testing.fireEvent;
let unmount = (): void => undefined;

/** a fresh page with the Sound card on screen; the preview plays nothing */
const show = async () => {
	const testing = await import('@testing-library/svelte');
	fireEvent = testing.fireEvent;
	unmount = testing.cleanup;
	const state = await import('#lib/state/index.js');
	state.loadSaved();
	const { listen } = await import('#lib/components/listen/index.js');
	const preview = {
		play: vi.spyOn(listen.preview, 'play').mockResolvedValue(),
		stop: vi.spyOn(listen.preview, 'stop').mockReturnValue()
	};
	const { making } = await import('#lib/components/file/making.svelte.js');
	const { default: SoundCard } = await import('#lib/components/sound/SoundCard.svelte');
	testing.render(SoundCard);
	return { ...state, preview, making };
};

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const colours = () => screen.getByRole('group', { name: 'Colour' });
const texture = () => screen.getByRole('group', { name: 'Texture' });

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});
afterEach(() => {
	unmount();
	vi.restoreAllMocks();
});

describe('colour', () => {
	test('the seven colours, Brown chosen at first', async () => {
		await show();
		const names = ['Deep', 'Brown', 'Pink', 'Grey', 'White', 'Blue', 'Violet'];
		for (const name of names) expect(button(name)).toBeInTheDocument();
		expect(button('Brown')).toHaveAttribute('aria-pressed', 'true');
		expect(button('Pink')).toHaveAttribute('aria-pressed', 'false');
		expect(screen.getByRole('heading', { name: 'Sound Brown' })).toBeInTheDocument();
	});

	test('a colour button chooses that colour', async () => {
		const { sound } = await show();
		await fireEvent.click(button('Pink'));
		expect(sound.params.tilt).toBe(-3);
		expect(button('Pink')).toHaveAttribute('aria-pressed', 'true');
		expect(button('Brown')).toHaveAttribute('aria-pressed', 'false');
		expect(screen.getByRole('heading', { name: 'Sound Pink' })).toBeInTheDocument();
	});

	test('Grey sets its shaping and is the one chosen', async () => {
		const { sound } = await show();
		await fireEvent.click(button('Grey'));
		expect(sound.params).toMatchObject(GREY);
		expect(button('Grey')).toHaveAttribute('aria-pressed', 'true');
		expect(button('Pink')).toHaveAttribute('aria-pressed', 'false');
	});

	test('between colours none is chosen and the sound is Custom', async () => {
		const { sound } = await show();
		sound.set({ tilt: -4.5 });
		await vi.waitFor(() => {
			expect(screen.getByRole('heading', { name: 'Sound Custom' })).toBeInTheDocument();
		});
		for (const pressed of screen.getAllByRole('button', { pressed: true }))
			expect(colours()).not.toContainElement(pressed);
	});

	test('right-click locks the colour, and says so', async () => {
		const { sound, toast } = await show();
		await fireEvent.contextMenu(button('Pink'));
		expect(sound.isLocked('tilt')).toBe(true);
		expect(toast.message).toBe('Colour locked');
	});

	test('a colour brighter than safe is off while the colour is held for the speakers in use', async () => {
		localStorage.setItem(
			'agn.s',
			JSON.stringify({
				spk: [{ id: 'desk', name: 'Desk', low_hz: 80 }],
				spkOn: 'desk',
				spkLock: { tilt: true }
			})
		);
		await show();
		expect(button('White')).toBeDisabled();
		expect(button('White')).toHaveAttribute(
			'title',
			"Locked: outside what's safe for Desk (Settings > My speakers to unlock)"
		);
		expect(button('Pink')).toBeEnabled();
	});
});

describe('texture', () => {
	test('Smooth at first, and no density slider', async () => {
		await show();
		expect(button('Smooth')).toHaveAttribute('aria-pressed', 'true');
		expect(screen.queryByRole('slider', { name: 'Density' })).not.toBeInTheDocument();
	});

	test('the density slider shows only for velvet and crackle', async () => {
		const { sound } = await show();
		for (const [grain, density] of [
			['Velvet', true],
			['Flat', false],
			['Crackle', true],
			['Smooth', false]
		] as const) {
			await fireEvent.click(button(grain));
			expect(button(grain)).toHaveAttribute('aria-pressed', 'true');
			expect(sound.params.grain).toBe(grain.toLowerCase());
			const slider = screen.queryByRole('slider', { name: 'Density' });
			if (density) expect(slider).toBeInTheDocument();
			else expect(slider).not.toBeInTheDocument();
		}
	});

	test('right-click locks the texture', async () => {
		const { sound, toast } = await show();
		await fireEvent.contextMenu(texture());
		expect(sound.isLocked('grain')).toBe(true);
		expect(toast.message).toBe('Texture locked');
	});
});

describe('Randomize, Nudge, Reset', () => {
	test('Randomize makes a new sound', async () => {
		vi.spyOn(Math, 'random').mockImplementation(xorshift(1));
		const { sound } = await show();
		await fireEvent.click(button(/Randomize/));
		expect(sound.params).not.toEqual(DEFAULTS);
	});

	test('Nudge moves the sound a little', async () => {
		vi.spyOn(Math, 'random').mockImplementation(xorshift(2));
		const { sound } = await show();
		await fireEvent.click(button(/Nudge/));
		expect(sound.params).not.toEqual(DEFAULTS);
	});

	test('Reset brings the sound back', async () => {
		const { sound } = await show();
		sound.set({ tilt: 3, bass: 6 });
		await fireEvent.click(button('Reset'));
		expect(sound.params).toEqual(DEFAULTS);
	});

	test('a locked setting stays through Randomize', async () => {
		vi.spyOn(Math, 'random').mockImplementation(xorshift(4));
		const { sound } = await show();
		await fireEvent.contextMenu(colours());
		await fireEvent.click(button(/Randomize/));
		expect(sound.params.tilt).toBe(DEFAULTS.tilt);
	});

	test('while the file is being made the sound can’t be changed here', async () => {
		const { making } = await show();
		making.busy = true;
		await vi.waitFor(() => {
			expect(button(/Randomize/)).toBeDisabled();
		});
		for (const name of [/Nudge/, 'Reset', 'Pink', 'Velvet']) expect(button(name)).toBeDisabled();
	});
});

describe('Listen', () => {
	test('Listen plays, and turns into Stop; Stop turns it back', async () => {
		const { preview } = await show();
		await fireEvent.click(button('▶ Listen'));
		await vi.waitFor(() => {
			expect(button('■ Stop')).toBeInTheDocument();
		});
		expect(preview.play).toHaveBeenCalled();
		await fireEvent.click(button('■ Stop'));
		expect(button('▶ Listen')).toBeInTheDocument();
		expect(preview.stop).toHaveBeenCalled();
	});

	test('the volume slider sets the preview volume', async () => {
		const { prefs } = await show();
		const volume = screen.getByRole('slider', { name: 'Preview volume' });
		expect(volume).toHaveValue('50');
		await fireEvent.input(volume, { target: { value: '30' } });
		expect(prefs.volume).toBe(30);
		expect(screen.getByText('30%')).toBeInTheDocument();
	});
});

test('the colour slider shows and changes the colour', async () => {
	const { sound } = await show();
	const slider = screen.getByRole('slider', { name: 'Colour' });
	expect(screen.getByText('-6 dB/oct')).toBeInTheDocument();
	await fireEvent.input(slider, { target: { value: '0' } });
	expect(sound.params.tilt).toBe(0);
	expect(button('White')).toHaveAttribute('aria-pressed', 'true');
});

test('the code of the sound is on the card', async () => {
	await show();
	expect(screen.getByRole('textbox', { name: 'Sound code' })).toHaveValue(
		'AGN1-092HNN-3AGR3-SJZHC-PBK9D-H3RDX'
	);
});
