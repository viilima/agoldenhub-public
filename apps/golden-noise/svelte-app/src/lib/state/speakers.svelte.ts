// My speakers and the speaker settings (Settings → Speakers). Saved in `agn.s`: `spk`, `spkOn`, `spkKeep`, `spkLock`,
// `spkModel`, `safeBass`. The Claude key is not here: the host keeps it, encrypted (components/speakers/key.ts).
import { type Limits, limitsOf } from '#lib/components/speakers/model.js';
import { LIMITED_KEYS, type LimitedKey } from '#lib/components/speakers/presets.js';
import { parseSpeakerSettings, type Speaker } from '#lib/components/speakers/saved.js';
import { store, stored } from './stored.js';

const allHolds = (on: boolean): Record<LimitedKey, boolean> =>
	Object.fromEntries(LIMITED_KEYS.map((key) => [key, on])) as Record<LimitedKey, boolean>;

class Speakers {
	list = $state<Speaker[]>([]);
	inUseId = $state<string | null>(null);
	keepSafe = $state(false);
	holds = $state<Record<LimitedKey, boolean>>(allHolds(false));
	model = $state('');
	safeBass = $state(false);

	/** the speakers in use, or null */
	inUse = $derived(this.list.find((s) => s.id === this.inUseId) ?? null);
	/** their safe limits, or null without speakers in use */
	limits: Limits | null = $derived(this.inUse ? limitsOf(this.inUse) : null);

	load(): void {
		const saved = parseSpeakerSettings(stored());
		this.list = saved.speakers;
		this.inUseId = saved.inUse;
		this.keepSafe = saved.keepSafe;
		this.holds = saved.held;
		this.model = saved.model;
		this.safeBass = saved.safeBass;
	}

	/** is this setting held at the safe line right now (speakers in use and its hold on)? */
	isHeld(key: string): boolean {
		return !!this.inUse && LIMITED_KEYS.some((k) => k === key && this.holds[k]);
	}

	#saveList(): void {
		store({ spk: $state.snapshot(this.list), spkOn: this.inUseId });
	}

	/** adds or replaces (same id) a speaker, and uses it */
	put(speaker: Speaker, use: boolean): void {
		const at = this.list.findIndex((s) => s.id === speaker.id);
		if (at >= 0) this.list[at] = speaker;
		else this.list.push(speaker);
		if (use || !this.inUseId) this.inUseId = speaker.id;
		this.#saveList();
	}

	use(id: string): void {
		this.inUseId = id;
		this.#saveList();
	}

	remove(id: string): void {
		this.list = this.list.filter((s) => s.id !== id);
		if (this.inUseId === id) this.inUseId = this.list[0]?.id ?? null;
		this.#saveList();
	}

	setKeepSafe(on: boolean): void {
		this.keepSafe = on;
		store({ spkKeep: on });
	}

	setHold(key: LimitedKey, on: boolean): void {
		this.holds = { ...this.holds, [key]: on };
		store({ spkLock: { ...this.holds } });
	}

	/** every hold on (on) or off */
	setAllHolds(on: boolean): void {
		this.holds = allHolds(on);
		store({ spkLock: { ...this.holds } });
	}

	setModel(model: string): void {
		this.model = model;
		store({ spkModel: model });
	}

	setSafeBass(on: boolean): void {
		this.safeBass = on;
		store({ safeBass: on });
	}
}

export const speakers = new Speakers();
