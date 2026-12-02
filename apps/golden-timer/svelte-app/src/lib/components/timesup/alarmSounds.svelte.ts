// The alarm sounds: one or several (Settings → Alarm sound). The sound that rings next is always also kept in
// `ff.asound` (raw) and `ff.asoundName`, where the ringing code (and, later, Android's background alarm) reads it;
// after each alarm the next one takes its place, in order or at random. The list itself is in IndexedDB.
import { read, readJson, remove, write, writeJson } from '@agoldenhub/page';
import { fixNext, followingSound, moveSound, soundId, withLegacySound } from './model.js';
import { cryptoRandom } from '@agoldenhub/types';
import {
	type AlarmSound,
	isSoundData,
	NEXT_KEY,
	ORDER_KEY,
	parseNext,
	parseOrder,
	parseSoundList,
	SOUND_KEY,
	SOUND_NAME_KEY,
	type SoundOrder
} from './saved.js';
import { idbSoundStore, type SoundStore } from './soundStore.js';
import { MAX_SOUNDS } from './sounds.js';
import { texts } from './texts.js';

class AlarmSounds {
	list = $state.raw<readonly AlarmSound[]>([]);
	order = $state<SoundOrder>(parseOrder(readJson(ORDER_KEY)));
	/** the id of the sound that rings next ('' = the beeps) */
	next = $state(parseNext(readJson(NEXT_KEY)));
	/** false until the list has been read from IndexedDB */
	ready = $state(false);
	#store: SoundStore = idbSoundStore;

	get full(): boolean {
		return this.list.length >= MAX_SOUNDS;
	}

	/** what Settings shows as the alarm sound */
	get label(): string {
		const [first] = this.list;
		if (!first) return read(SOUND_KEY) && !this.ready ? texts.customSound : texts.beeps;
		return this.list.length === 1 ? first.name : texts.sounds(this.list.length);
	}

	/** the sound file that rings now (a data: URL), or null for the beeps. Once the list is read it is the one to trust:
	 * the copy in `ff.asound` may not have fitted in storage (sounds are up to 3 MB). */
	current(): string | null {
		if (!this.ready) {
			const kept = read(SOUND_KEY);
			return kept && isSoundData(kept) ? kept : null;
		}
		return this.list.find((each) => each.id === this.next)?.data ?? null;
	}

	/** Reads the list (once, at start). The one sound the earlier app kept before lists becomes the list. */
	async load(store: SoundStore = idbSoundStore, now = Date.now()): Promise<void> {
		this.#store = store;
		const saved = parseSoundList(await store.load());
		const list = withLegacySound(
			saved,
			{ data: read(SOUND_KEY), name: read(SOUND_NAME_KEY) },
			soundId(now, cryptoRandom),
			texts.customSound
		);
		this.list = list;
		if (list !== saved) await store.save(list);
		this.ready = true;
		this.setNext(fixNext(this.#ids(), this.next));
	}

	/** makes a sound of the list the one that rings next (an unknown id: the first; an empty list: the beeps) */
	setNext(id: string): void {
		const sound = this.list.find((each) => each.id === id) ?? this.list[0];
		if (sound) {
			if (read(SOUND_KEY) !== sound.data) write(SOUND_KEY, sound.data);
			// storage full: no copy rather than the previous sound's (the page rings from the list either way)
			if (read(SOUND_KEY) !== sound.data) remove(SOUND_KEY);
			write(SOUND_NAME_KEY, sound.name);
		} else {
			remove(SOUND_KEY);
			remove(SOUND_NAME_KEY);
		}
		this.next = sound?.id ?? '';
		writeJson(NEXT_KEY, this.next);
	}

	setOrder(order: SoundOrder): void {
		this.order = order;
		writeJson(ORDER_KEY, order);
	}

	/** adds a sound (a data: URL); false when the list is full */
	add(name: string, data: string, now = Date.now()): boolean {
		if (this.full) return false;
		this.#change([...this.list, { id: soundId(now, cryptoRandom), name, data }]);
		return true;
	}

	remove(id: string): void {
		this.#change(this.list.filter((sound) => sound.id !== id));
	}

	move(id: string, by: -1 | 1): void {
		this.#change(moveSound(this.list, id, by));
	}

	/** after an alarm: the next sound takes its place */
	advance(random: () => number = cryptoRandom): void {
		if (this.list.length < 2) return;
		this.setNext(followingSound(this.#ids(), this.next, this.order, random));
	}

	#ids(): string[] {
		return this.list.map((sound) => sound.id);
	}

	#change(list: readonly AlarmSound[]): void {
		this.list = list;
		void this.#store.save(list);
		this.setNext(fixNext(this.#ids(), this.next));
	}
}

export const alarmSounds = new AlarmSounds();
