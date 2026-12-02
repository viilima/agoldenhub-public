import { beforeEach, expect, test, vi } from 'vitest';
import { addSounds } from '#lib/components/settings/actions.js';
import { alarmSounds, MAX_SOUND_BYTES, MAX_SOUNDS } from '#lib/components/timesup/index.js';
import { memory } from './memory.js';

const file = (name: string, size = 3): File =>
	new File([new Uint8Array(size)], name, { type: 'audio/mpeg' });

beforeEach(async () => {
	localStorage.clear();
	vi.restoreAllMocks();
	await alarmSounds.load(memory());
});

test('addSounds adds the files in the order picked, and the first one rings next', async () => {
	expect(await addSounds([file('a.mp3'), file('b.mp3')])).toEqual([]);
	expect(alarmSounds.list.map((each) => each.name)).toEqual(['a.mp3', 'b.mp3']);
	expect(alarmSounds.current()).toBe(alarmSounds.list[0]?.data);
});

test('a file over the size limit is skipped; one exactly at it is added', async () => {
	const skipped = await addSounds([
		file('long.mp3', MAX_SOUND_BYTES + 1),
		file('just.mp3', MAX_SOUND_BYTES)
	]);
	expect(skipped).toEqual([{ name: 'long.mp3', reason: 'tooBig' }]);
	expect(alarmSounds.list.map((each) => each.name)).toEqual(['just.mp3']);
});

test('once the list is full, the rest are skipped', async () => {
	for (let i = 1; i < MAX_SOUNDS; i++) alarmSounds.add(`${i}.mp3`, `data:audio/mpeg;base64,${i}`);
	const skipped = await addSounds([file('last.mp3'), file('one too many.mp3')]);
	expect(skipped).toEqual([{ name: 'one too many.mp3', reason: 'full' }]);
	expect(alarmSounds.list).toHaveLength(MAX_SOUNDS);
});

test('a file that cannot be read is skipped', async () => {
	vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(() => {
		throw new Error('no');
	});
	expect(await addSounds([file('a.mp3')])).toEqual([{ name: 'a.mp3', reason: 'unreadable' }]);
	expect(alarmSounds.list).toEqual([]);
});
