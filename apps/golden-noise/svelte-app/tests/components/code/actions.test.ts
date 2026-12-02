import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { codeOf } from '#lib/components/code/model.js';
import { DEFAULTS } from '#lib/components/sound/presets.js';

/** codeOf(DEFAULTS) */
const DEFAULT_CODE = 'AGN1-092HNN-3AGR3-SJZHC-PBK9D-H3RDX';
const WHITE = { ...DEFAULTS, tilt: 0, grain: 'velvet' as const, width: 40 };

const load = async (saved: Record<string, unknown> = {}) => {
	localStorage.setItem('agn.s', JSON.stringify(saved));
	const state = await import('#lib/state/index.js');
	state.loadSaved();
	const actions = await import('#lib/components/code/actions.js');
	const { making } = await import('#lib/components/file/making.svelte.js');
	return { ...state, ...actions, making };
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});
afterEach(() => {
	vi.unstubAllGlobals();
});

describe('copyCode', () => {
	test('puts the code on the clipboard and says so', async () => {
		const writeText = vi.fn(() => Promise.resolve());
		vi.stubGlobal('navigator', { clipboard: { writeText } });
		const { toast, copyCode } = await load();
		await copyCode(DEFAULT_CODE);
		expect(writeText).toHaveBeenCalledWith(DEFAULT_CODE);
		expect(toast.message).toBe('Code copied');
	});

	test('a refused clipboard says nothing (the code stays in the field to copy by hand)', async () => {
		vi.stubGlobal('navigator', {
			clipboard: { writeText: () => Promise.reject(new Error('NotAllowedError')) }
		});
		const { toast, copyCode } = await load();
		await copyCode(DEFAULT_CODE);
		expect(toast.shown).toBe(false);
	});

	test('no clipboard at all says nothing either', async () => {
		vi.stubGlobal('navigator', {});
		const { toast, copyCode } = await load();
		await expect(copyCode(DEFAULT_CODE)).resolves.toBeUndefined();
		expect(toast.shown).toBe(false);
	});
});

describe('loadCode', () => {
	test('sets the sound in the code, exactly, and says so', async () => {
		const { sound, toast, loadCode } = await load();
		expect(loadCode(codeOf(WHITE))).toBe(true);
		expect(sound.params).toEqual(WHITE);
		expect(toast.message).toBe('Sound loaded from its code');
	});

	test('finds the code inside other text (a file name)', async () => {
		const { sound, loadCode } = await load();
		expect(loadCode(`noise ${codeOf(WHITE)}.mp3`)).toBe(true);
		expect(sound.params).toEqual(WHITE);
	});

	test('locks don’t apply to a code', async () => {
		const { sound, loadCode } = await load({ locks: { tilt: 1, grain: 1 } });
		loadCode(codeOf(WHITE));
		expect(sound.params).toMatchObject({ tilt: 0, grain: 'velvet' });
	});

	test('text with no code, or a typo in it: nothing changes and the toast says why', async () => {
		const { sound, toast, loadCode } = await load();
		const typo = codeOf(WHITE).replace(/.$/, (c) => (c === 'X' ? 'Y' : 'X'));
		for (const text of ['hello', '', typo]) {
			expect(loadCode(text)).toBe(false);
			expect(sound.params).toEqual(DEFAULTS);
			expect(toast.message).toBe("That isn't a sound code (or it has a typo).");
		}
	});

	test('while the file is being made: nothing changes', async () => {
		const { sound, making, loadCode } = await load();
		making.busy = true;
		expect(loadCode(codeOf(WHITE))).toBe(false);
		expect(sound.params).toEqual(DEFAULTS);
	});
});
