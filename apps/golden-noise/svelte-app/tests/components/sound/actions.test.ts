import { beforeEach, describe, expect, test, vi } from 'vitest';
import { GREY, DEFAULTS, RANDOM_KEYS } from '#lib/components/sound/presets.js';
import { outside } from '#lib/components/speakers/model.js';
import { xorshift } from '#lib/engine/render.js';

/** a small desk speaker: safe from 80 Hz, bass +3 dB, colour −3 dB/oct, treble +6 dB, warmth 50 %, loudness 90 % */
const DESK = { id: 'desk', name: 'Desk', low_hz: 80, woofer_in: 3 };

/** a fresh page, with `agn.s` holding `saved` before it is read */
const load = async (saved: Record<string, unknown> = {}) => {
	localStorage.setItem('agn.s', JSON.stringify(saved));
	const state = await import('#lib/state/index.js');
	state.loadSaved();
	const actions = await import('#lib/components/sound/actions.js');
	const { making } = await import('#lib/components/file/making.svelte.js');
	return { ...state, ...actions, making };
};

/** the desk speaker in use, with "Keep Randomize and Nudge safe" as asked and no setting held */
const withDesk = (keepSafe: boolean) => load({ spk: [DESK], spkOn: 'desk', spkKeep: keepSafe });

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

describe('change', () => {
	test('sets exactly what it is given', async () => {
		const { sound, change } = await load();
		change({ tilt: 2.5, width: 40 });
		expect(sound.params).toEqual({ ...DEFAULTS, tilt: 2.5, width: 40 });
	});

	test('ignores locks (a slider, a code or a history entry is meant exactly)', async () => {
		const { sound, change } = await load({ locks: { tilt: 1 } });
		change({ tilt: 0 });
		expect(sound.params.tilt).toBe(0);
	});

	test('changes nothing while the file is being made', async () => {
		const { sound, change, making } = await load();
		making.busy = true;
		change({ tilt: 0 });
		expect(sound.params).toEqual(DEFAULTS);
	});

	test('a held setting stays at the speakers’ safe line', async () => {
		const { sound, change } = await load({ spk: [DESK], spkOn: 'desk', spkLock: { bass: true } });
		change({ bass: 12, mid: 5 });
		expect(sound.params.bass).toBe(3);
		expect(sound.params.mid).toBe(5);
	});
});

describe('chooseColor', () => {
	test('a colour sets its tilt and nothing else', async () => {
		const { sound, chooseColor } = await load();
		chooseColor('pink');
		expect(sound.params).toEqual({ ...DEFAULTS, tilt: -3 });
	});

	test('Grey sets its whole shaping', async () => {
		const { sound, chooseColor } = await load();
		chooseColor('grey');
		expect(sound.params).toEqual({ ...DEFAULTS, ...GREY });
	});

	test('leaving Grey takes its bass, middle and treble off', async () => {
		const { sound, chooseColor } = await load();
		chooseColor('grey');
		chooseColor('white');
		expect(sound.params).toMatchObject({ tilt: 0, bass: 0, mid: 0, treble: 0 });
	});

	test('a colour brighter than safe comes back to the line when the colour is held', async () => {
		const { sound, chooseColor } = await load({
			spk: [DESK],
			spkOn: 'desk',
			spkLock: { tilt: true }
		});
		chooseColor('white');
		expect(sound.params.tilt).toBe(-3);
	});
});

describe('Randomize', () => {
	test('makes a new sound from the random numbers it is given', async () => {
		const { sound, randomizeSound } = await load();
		randomizeSound(xorshift(1));
		expect(sound.params).not.toEqual(DEFAULTS);
	});

	test('the same seed makes the same sound', async () => {
		const first = await load();
		first.randomizeSound(xorshift(7));
		const once = { ...first.sound.params };
		first.resetSound();
		first.randomizeSound(xorshift(7));
		expect(first.sound.params).toEqual(once);
	});

	test('leaves the locked settings and the loudness in the file alone', async () => {
		const { sound, change, randomizeSound } = await load({ locks: { tilt: 1, width: 1 } });
		change({ level: 70 });
		for (const seed of SEEDS) {
			randomizeSound(xorshift(seed));
			expect(sound.params).toMatchObject({ tilt: DEFAULTS.tilt, width: 100, level: 70 });
		}
	});

	test('the colour lock also keeps Grey’s shaping', async () => {
		const { sound, chooseColor, toggleLock, randomizeSound } = await load();
		chooseColor('grey');
		toggleLock('tilt', 'Colour');
		randomizeSound(xorshift(3));
		expect(sound.params).toMatchObject(GREY);
	});

	test('with speakers in use and “keep safe” on, stays inside their safe range', async () => {
		const { sound, speakers, randomizeSound } = await withDesk(true);
		const limits = speakers.limits;
		expect(limits).not.toBeNull();
		for (const seed of SEEDS) {
			randomizeSound(xorshift(seed));
			if (limits) expect(outside(sound.params, limits), `seed ${seed}`).toEqual({});
		}
	});

	test('with “keep safe” off, the same seeds go outside the safe range', async () => {
		const { sound, speakers, randomizeSound } = await withDesk(false);
		const limits = speakers.limits;
		const wentOutside = SEEDS.some((seed) => {
			randomizeSound(xorshift(seed));
			return !!limits && Object.keys(outside(sound.params, limits)).length > 0;
		});
		expect(wentOutside).toBe(true);
	});

	test('“keep safe” with no speakers in use keeps nothing', async () => {
		const { sound, randomizeSound } = await load({ spk: [DESK], spkKeep: true });
		const lows = SEEDS.map((seed) => {
			randomizeSound(xorshift(seed));
			return sound.params.low;
		});
		expect(Math.min(...lows)).toBeLessThan(80);
	});

	test('“keep safe” leaves a locked setting where it is, even outside the safe range', async () => {
		const { sound, change, toggleLock, randomizeSound } = await withDesk(true);
		change({ tilt: 0 });
		toggleLock('tilt', 'Colour');
		randomizeSound(xorshift(5));
		expect(sound.params.tilt).toBe(0);
	});

	test('changes nothing while the file is being made', async () => {
		const { sound, making, randomizeSound } = await load();
		making.busy = true;
		randomizeSound(xorshift(1));
		expect(sound.params).toEqual(DEFAULTS);
	});
});

describe('Nudge', () => {
	test('moves the sound a little', async () => {
		const { sound, nudgeSound } = await load();
		nudgeSound(xorshift(1));
		expect(sound.params).not.toEqual(DEFAULTS);
	});

	test('leaves the locked settings alone', async () => {
		const { sound, nudgeSound } = await load({ locks: { tilt: 1, low: 1, high: 1 } });
		for (const seed of SEEDS) nudgeSound(xorshift(seed));
		expect(sound.params).toMatchObject({ tilt: -6, low: 20, high: 20000 });
	});

	test('with everything locked: nothing moves and the toast says so', async () => {
		const locks = Object.fromEntries(RANDOM_KEYS.map((key) => [key, 1]));
		const { sound, toast, nudgeSound } = await load({ locks });
		nudgeSound(xorshift(1));
		expect(sound.params).toEqual(DEFAULTS);
		expect(toast.message).toBe('Everything is locked.');
		expect(toast.shown).toBe(true);
	});

	test('with speakers in use and “keep safe” on, stays inside their safe range', async () => {
		const { sound, speakers, change, nudgeSound } = await withDesk(true);
		change({ low: 80 });
		const limits = speakers.limits;
		for (const seed of SEEDS) {
			nudgeSound(xorshift(seed));
			if (limits) expect(outside(sound.params, limits), `seed ${seed}`).toEqual({});
		}
	});

	test('changes nothing while the file is being made', async () => {
		const { sound, making, nudgeSound } = await load();
		making.busy = true;
		nudgeSound(xorshift(1));
		expect(sound.params).toEqual(DEFAULTS);
	});
});

describe('Reset', () => {
	test('brings every free setting back to its default, but not the loudness in the file', async () => {
		const { sound, change, resetSound } = await load();
		change({ tilt: 3, grain: 'crackle', bass: 6, width: 10, level: 60 });
		resetSound();
		expect(sound.params).toEqual({ ...DEFAULTS, level: 60 });
	});

	test('leaves the locked settings alone', async () => {
		const { sound, change, toggleLock, resetSound } = await load();
		change({ tilt: 3, bass: 6 });
		toggleLock('bass', 'Bass');
		resetSound();
		expect(sound.params).toMatchObject({ tilt: DEFAULTS.tilt, bass: 6 });
	});

	test('with speakers in use and “keep safe” on, the default low cut comes up to their safe line', async () => {
		const { sound, resetSound } = await withDesk(true);
		resetSound();
		expect(sound.params.low).toBe(80);
	});

	test('changes nothing while the file is being made', async () => {
		const { sound, change, making, resetSound } = await load();
		change({ tilt: 3 });
		making.busy = true;
		resetSound();
		expect(sound.params.tilt).toBe(3);
	});
});

describe('toggleLock', () => {
	test('locks, then unlocks, and the toast says which', async () => {
		const { sound, toast, toggleLock } = await load();
		toggleLock('bass', 'Bass');
		expect(sound.isLocked('bass')).toBe(true);
		expect(toast.message).toBe('Bass locked');
		toggleLock('bass', 'Bass');
		expect(sound.isLocked('bass')).toBe(false);
		expect(toast.message).toBe('Bass unlocked');
	});
});

describe('makeSafe', () => {
	test('without speakers in use does nothing and says nothing', async () => {
		const { sound, toast, change, makeSafe } = await load();
		change({ tilt: 3 });
		makeSafe();
		expect(sound.params.tilt).toBe(3);
		expect(toast.shown).toBe(false);
	});

	test('brings everything outside the safe range inside, and says so', async () => {
		const { sound, speakers, toast, change, makeSafe } = await withDesk(false);
		change({ low: 20, steep: 0, tilt: 3, bass: 9, treble: 9, warmth: 80, level: 100, mid: 4 });
		makeSafe();
		expect(sound.params).toMatchObject({
			low: 80,
			steep: 1,
			tilt: -3,
			bass: 3,
			treble: 6,
			warmth: 50,
			level: 90,
			mid: 4
		});
		if (speakers.limits) expect(outside(sound.params, speakers.limits)).toEqual({});
		expect(toast.message).toBe('Brought inside the safe range');
	});

	test('moves locked settings too (it is asked for exactly)', async () => {
		const { sound, change, toggleLock, makeSafe } = await withDesk(false);
		change({ tilt: 3 });
		toggleLock('tilt', 'Colour');
		makeSafe();
		expect(sound.params.tilt).toBe(-3);
	});
});

describe('holdToSpeakers', () => {
	test('without speakers in use changes nothing', async () => {
		const { sound, change, holdToSpeakers } = await load({ spkLock: { low: true } });
		change({ low: 10 });
		holdToSpeakers();
		expect(sound.params.low).toBe(10);
	});

	test('brings only the held settings back to the safe line', async () => {
		const { sound, speakers, holdToSpeakers } = await withDesk(false);
		sound.set({ tilt: 3, bass: 9 });
		speakers.setHold('bass', true);
		holdToSpeakers();
		expect(sound.params).toMatchObject({ tilt: 3, bass: 3 });
	});

	test('a raised low cut takes the high cut well above it', async () => {
		const { sound, speakers, holdToSpeakers } = await withDesk(false);
		sound.set({ low: 20, high: 200 });
		speakers.setHold('low', true);
		holdToSpeakers();
		expect(sound.params).toMatchObject({ low: 80, high: 640 });
	});

	test('nothing outside the line: nothing changes', async () => {
		const { sound, speakers, holdToSpeakers } = await withDesk(false);
		sound.set({ low: 100 });
		speakers.setAllHolds(true);
		const before = { ...sound.params };
		holdToSpeakers();
		expect(sound.params).toEqual(before);
	});
});

test('Make it safe does nothing, and says nothing, while the file is being made', async () => {
	const { sound, makeSafe, making, toast } = await withDesk(false);
	making.busy = true;
	makeSafe();
	expect([sound.params.low, toast.message]).toEqual([DEFAULTS.low, '']);
});
