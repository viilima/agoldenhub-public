import { isRecord } from '@agoldenhub/types';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { parseSpeaker, type Speaker } from '#lib/components/speakers/saved.js';

const speaker = (id: string, fields: Record<string, unknown> = {}): Speaker => {
	const parsed = parseSpeaker({ id, name: id.toUpperCase(), ...fields });
	if (!parsed) throw new Error('not a speaker');
	return parsed;
};

const load = async (saved?: Record<string, unknown>) => {
	if (saved) localStorage.setItem('agn.s', JSON.stringify(saved));
	const { speakers } = await import('#lib/state/speakers.svelte.js');
	const stored = await import('#lib/state/stored.js');
	speakers.load();
	return { speakers, ...stored };
};
const saved = (): Record<string, unknown> => {
	const value: unknown = JSON.parse(localStorage.getItem('agn.s') ?? '{}');
	return isRecord(value) ? value : {};
};

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

describe('load', () => {
	test('no speakers, nothing held, the cheapest model when nothing is stored', async () => {
		const { speakers } = await load();
		expect(speakers.list).toEqual([]);
		expect(speakers.inUse).toBeNull();
		expect(speakers.limits).toBeNull();
		expect(speakers.keepSafe).toBe(false);
		expect(Object.values(speakers.holds).every((on) => !on)).toBe(true);
		expect(speakers.model).toBe('claude-haiku-5-5');
		expect(speakers.safeBass).toBe(false);
	});

	test('loads the stored speakers, the one in use and the settings', async () => {
		const { speakers } = await load({
			spk: [{ id: 'a', name: 'A', low_hz: 80 }, { id: 'b' }],
			spkOn: 'a',
			spkKeep: true,
			spkLock: { low: true, tilt: false },
			spkModel: 'claude-opus-5-5',
			safeBass: true
		});
		expect(speakers.list.map((s) => s.id)).toEqual(['a', 'b']);
		expect(speakers.inUse?.name).toBe('A');
		expect(speakers.limits?.low).toBe(80);
		expect(speakers.keepSafe).toBe(true);
		expect(speakers.holds.low).toBe(true);
		expect(speakers.holds.tilt).toBe(false);
		expect(speakers.model).toBe('claude-opus-5-5');
		expect(speakers.safeBass).toBe(true);
	});

	test('speakers in use that are not in the list: none in use', async () => {
		const { speakers } = await load({ spk: [{ id: 'a' }], spkOn: 'gone' });
		expect(speakers.inUse).toBeNull();
		expect(speakers.limits).toBeNull();
	});
});

describe('isHeld', () => {
	test('only with speakers in use, and only for a limited setting whose hold is on', async () => {
		const { speakers } = await load({ spk: [{ id: 'a' }], spkLock: { low: true } });
		expect(speakers.isHeld('low')).toBe(false);
		speakers.use('a');
		expect(speakers.isHeld('low')).toBe(true);
		expect(speakers.isHeld('bass')).toBe(false);
		expect(speakers.isHeld('mid')).toBe(false);
	});
});

describe('the list', () => {
	test('put adds a speaker and, the first one, uses it', async () => {
		const { speakers, flush } = await load();
		speakers.put(speaker('a'), false);
		expect(speakers.inUse?.id).toBe('a');
		flush();
		expect(saved()).toMatchObject({ spk: [{ id: 'a', name: 'A' }], spkOn: 'a' });
	});

	test('put with use switches to it; without, the one in use stays', async () => {
		const { speakers } = await load();
		speakers.put(speaker('a'), true);
		speakers.put(speaker('b'), false);
		expect(speakers.inUse?.id).toBe('a');
		speakers.put(speaker('c'), true);
		expect(speakers.inUse?.id).toBe('c');
	});

	test('put with the same id replaces it in its place', async () => {
		const { speakers } = await load();
		speakers.put(speaker('a'), true);
		speakers.put(speaker('b'), false);
		speakers.put(speaker('a', { name: 'New name' }), false);
		expect(speakers.list.map((s) => s.name)).toEqual(['New name', 'B']);
	});

	test('the limits follow the speakers in use', async () => {
		const { speakers } = await load();
		speakers.put(speaker('a', { low_hz: 50 }), true);
		speakers.put(speaker('b', { low_hz: 120 }), false);
		expect(speakers.limits?.low).toBe(50);
		speakers.use('b');
		expect(speakers.limits?.low).toBe(120);
	});

	test('remove takes it away; removing the one in use uses the first left', async () => {
		const { speakers, flush } = await load();
		speakers.put(speaker('a'), true);
		speakers.put(speaker('b'), false);
		speakers.put(speaker('c'), true);
		speakers.remove('c');
		expect(speakers.inUse?.id).toBe('a');
		speakers.remove('b');
		expect(speakers.list.map((s) => s.id)).toEqual(['a']);
		expect(speakers.inUse?.id).toBe('a');
		speakers.remove('a');
		expect(speakers.inUse).toBeNull();
		flush();
		expect(saved()).toMatchObject({ spk: [], spkOn: null });
	});
});

describe('settings', () => {
	test('setKeepSafe saves spkKeep', async () => {
		const { speakers, flush } = await load();
		speakers.setKeepSafe(true);
		flush();
		expect(speakers.keepSafe).toBe(true);
		expect(saved()).toEqual({ spkKeep: true });
	});

	test('setHold holds one setting and saves every hold as spkLock', async () => {
		const { speakers, flush } = await load();
		speakers.setHold('bass', true);
		flush();
		expect(speakers.holds.bass).toBe(true);
		expect(speakers.holds.low).toBe(false);
		expect(saved().spkLock).toEqual({
			low: false,
			steep: false,
			tilt: false,
			bass: true,
			treble: false,
			warmth: false,
			level: false
		});
	});

	test('setAllHolds turns every hold on or off', async () => {
		const { speakers } = await load({ spkLock: { bass: true } });
		speakers.setAllHolds(true);
		expect(Object.values(speakers.holds).every((on) => on)).toBe(true);
		speakers.setAllHolds(false);
		expect(Object.values(speakers.holds).some((on) => on)).toBe(false);
	});

	test('setModel and setSafeBass save spkModel and safeBass', async () => {
		const { speakers, flush } = await load();
		speakers.setModel('claude-sonnet-5-5');
		speakers.setSafeBass(true);
		flush();
		expect(speakers.model).toBe('claude-sonnet-5-5');
		expect(speakers.safeBass).toBe(true);
		expect(saved()).toEqual({ spkModel: 'claude-sonnet-5-5', safeBass: true });
	});
});
