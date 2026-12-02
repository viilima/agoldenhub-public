import { beforeEach, expect, test, vi } from 'vitest';
import type { SoundStore } from '#lib/components/timesup/soundStore.js';

const load = async () =>
	(await import('#lib/components/timesup/alarmSounds.svelte.js')).alarmSounds;

/** a sound store in memory, holding `list` */
function memory(list: unknown = null): SoundStore & { saved: unknown[] } {
	const saved: unknown[] = [];
	let held = list;
	return {
		saved,
		load: () => Promise.resolve(held),
		save: (next) => {
			held = next;
			saved.push(next);
			return Promise.resolve();
		}
	};
}

const sound = (id: string) => ({ id, name: `${id}.mp3`, data: `data:audio/mpeg;base64,${id}` });

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('no sounds: the beeps ring, nothing is kept in ff.asound', async () => {
	const sounds = await load();
	await sounds.load(memory());
	expect(sounds.list).toEqual([]);
	expect(sounds.current()).toBeNull();
	expect(sounds.label).toBe('Beeps (built in)');
	expect(localStorage.getItem('ff.asnext')).toBe('""');
});

test('the one sound the earlier app kept (ff.asound, raw) becomes the list', async () => {
	localStorage.setItem('ff.asound', 'data:audio/mpeg;base64,OLD');
	localStorage.setItem('ff.asoundName', 'old bell.mp3');
	const store = memory();
	const sounds = await load();
	expect(sounds.label).toBe('Custom sound');
	await sounds.load(store);
	expect(sounds.list).toHaveLength(1);
	expect(sounds.list[0]).toMatchObject({
		name: 'old bell.mp3',
		data: 'data:audio/mpeg;base64,OLD'
	});
	expect(store.saved).toHaveLength(1);
	expect(sounds.label).toBe('old bell.mp3');
	expect(sounds.current()).toBe('data:audio/mpeg;base64,OLD');
});

test('a saved list and the saved next sound: that one is in ff.asound', async () => {
	localStorage.setItem('ff.asnext', '"b"');
	const sounds = await load();
	await sounds.load(memory([sound('a'), sound('b'), { broken: true }]));
	expect(sounds.list.map((each) => each.id)).toEqual(['a', 'b']);
	expect(sounds.next).toBe('b');
	expect(localStorage.getItem('ff.asound')).toBe('data:audio/mpeg;base64,b');
	expect(localStorage.getItem('ff.asoundName')).toBe('b.mp3');
	expect(sounds.label).toBe('2 sounds');
});

test('a next sound that is gone: the first one rings next', async () => {
	localStorage.setItem('ff.asnext', '"gone"');
	const sounds = await load();
	await sounds.load(memory([sound('a'), sound('b')]));
	expect(sounds.next).toBe('a');
	expect(localStorage.getItem('ff.asnext')).toBe('"a"');
});

test('advance in order goes round, at random never repeats', async () => {
	const sounds = await load();
	await sounds.load(memory([sound('a'), sound('b'), sound('c')]));
	sounds.advance();
	expect(sounds.next).toBe('b');
	sounds.setOrder('random');
	expect(localStorage.getItem('ff.asorder')).toBe('"random"');
	sounds.advance(() => 0.99);
	expect(sounds.next).toBe('c');
	expect(localStorage.getItem('ff.asound')).toBe('data:audio/mpeg;base64,c');
});

test('add, move and remove save the list; the last one removed brings the beeps back', async () => {
	const store = memory();
	const sounds = await load();
	await sounds.load(store);
	expect(sounds.add('bell.mp3', 'data:bell')).toBe(true);
	expect(sounds.add('gong.mp3', 'data:gong')).toBe(true);
	const [bell, gong] = sounds.list;
	expect(sounds.next).toBe(bell?.id);
	sounds.move(gong?.id ?? '', -1);
	expect(sounds.list.map((each) => each.name)).toEqual(['gong.mp3', 'bell.mp3']);
	sounds.remove(bell?.id ?? '');
	expect(sounds.next).toBe(gong?.id);
	expect(sounds.current()).toBe('data:gong');
	sounds.remove(gong?.id ?? '');
	expect(sounds.current()).toBeNull();
	expect(localStorage.getItem('ff.asoundName')).toBeNull();
	expect(store.saved.at(-1)).toEqual([]);
});

test('no more than ten sounds', async () => {
	const sounds = await load();
	await sounds.load(memory());
	for (let index = 0; index < 10; index++)
		expect(sounds.add(`${index}`, `data:${index}`)).toBe(true);
	expect(sounds.full).toBe(true);
	expect(sounds.add('one more', 'data:more')).toBe(false);
	expect(sounds.list).toHaveLength(10);
});

test('storage too full for the next sound: it still rings, and the old copy is not left in ff.asound', async () => {
	const sounds = await load();
	await sounds.load(memory([sound('a'), sound('big')]));
	expect(localStorage.getItem('ff.asound')).toBe(sound('a').data);
	const setItem = Storage.prototype.setItem.bind(localStorage);
	vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
		if (key === 'ff.asound') throw new DOMException('full', 'QuotaExceededError');
		setItem(key, value);
	});
	sounds.setNext('big');
	expect(sounds.next).toBe('big');
	expect(sounds.current()).toBe(sound('big').data);
	expect(localStorage.getItem('ff.asound')).toBeNull();
	vi.restoreAllMocks();
});
