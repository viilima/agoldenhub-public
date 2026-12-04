import { expect, test } from 'vitest';
import { num, parseSpeaker, parseSpeakerSettings } from '#lib/components/speakers/saved.js';

test('numbers typed by hand were strings; empty or non-numbers are null', () => {
	expect(num(4)).toBe(4);
	expect(num('5.5')).toBe(5.5);
	expect(num('')).toBeNull();
	expect(num('abc')).toBeNull();
	expect(num(null)).toBeNull();
	expect(num(Infinity)).toBeNull();
});

test('a speaker as the app saved it', () => {
	const sp = parseSpeaker({
		id: 'x1',
		name: 'MEVOSTO DS19',
		kind: 'active',
		rms_w: '40',
		low_hz: 60,
		confidence: 'high',
		sources: ['https://a.example/x', 'javascript:alert(1)', 5],
		manual: false,
		editing: true
	});
	expect(sp).toMatchObject({
		id: 'x1',
		name: 'MEVOSTO DS19',
		kind: 'active',
		rms_w: 40,
		low_hz: 60,
		confidence: 'high',
		sources: ['https://a.example/x'],
		manual: false
	});
	expect(sp).not.toHaveProperty('editing');
});

test('no id, or no object, is no speaker', () => {
	expect(parseSpeaker({ name: 'x' })).toBeNull();
	expect(parseSpeaker('x')).toBeNull();
});

test('the settings: everything starts off, and the speakers in use must exist', () => {
	expect(parseSpeakerSettings({})).toEqual({
		speakers: [],
		inUse: null,
		keepSafe: false,
		held: {
			low: false,
			steep: false,
			tilt: false,
			bass: false,
			treble: false,
			warmth: false,
			level: false
		},
		model: 'claude-haiku-5-5',
		safeBass: false
	});
	const s = parseSpeakerSettings({
		spk: [{ id: 'a', name: 'A' }, 'junk'],
		spkOn: 'a',
		spkKeep: true,
		spkLock: { low: true, tilt: 1 },
		spkModel: 'claude-opus-5-5',
		safeBass: true
	});
	expect(s.speakers.map((x) => x.id)).toEqual(['a']);
	expect(s).toMatchObject({ inUse: 'a', keepSafe: true, model: 'claude-opus-5-5', safeBass: true });
	expect(s.held.low).toBe(true);
	expect(s.held.tilt).toBe(false);
	expect(parseSpeakerSettings({ spkOn: 'gone', spkModel: 'gpt' })).toMatchObject({
		inUse: null,
		model: 'claude-haiku-5-5'
	});
});

test('a list is no speaker, and a missing field is its empty value', () => {
	expect(parseSpeaker([{ id: 'a' }])).toBeNull();
	expect(parseSpeaker({ id: 'a' })).toMatchObject({
		name: '',
		kind: null,
		rms_w: null,
		sources: [],
		at: 0,
		manual: false,
		edited: false
	});
});

test('settings stored as a list or with a list as the locks: nothing held', () => {
	expect(parseSpeakerSettings({ spk: [{ id: 'a' }], spkOn: 'a', spkLock: [true] })).toMatchObject({
		inUse: 'a',
		held: { low: false, tilt: false }
	});
});
