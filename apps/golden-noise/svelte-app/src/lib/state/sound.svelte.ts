// The sound being made: its settings and which of them are locked (Randomize, Nudge and Reset leave a locked setting
// alone). Saved in `agn.s` as `p` and `locks` ({ key: 1 }).
import { isRecord } from '@agoldenhub/types';
import type { Locks } from '#lib/components/sound/model.js';
import { DEFAULTS, type ParamKey, type SoundParams } from '#lib/components/sound/presets.js';
import { paramsFromStored } from '#lib/components/sound/saved.js';
import { store, stored } from './stored.js';

function locksFromStored(raw: unknown): Partial<Record<ParamKey, boolean>> {
	if (!isRecord(raw)) return {};
	return Object.fromEntries(
		Object.keys(DEFAULTS)
			.filter((key) => raw[key])
			.map((key) => [key, true])
	);
}

class Sound {
	params = $state<SoundParams>({ ...DEFAULTS });
	locks = $state<Locks>({});

	/** what `agn.s` holds (once, before the first render) */
	load(): void {
		const saved = stored();
		this.params = paramsFromStored(saved);
		this.locks = locksFromStored(saved.locks);
	}

	/** these settings, exactly (a code, a history entry, a slider): locks don't apply */
	set(changes: Partial<SoundParams>): void {
		this.params = { ...this.params, ...changes };
		store({ p: { ...this.params } });
	}

	isLocked(key: ParamKey): boolean {
		return this.locks[key] === true;
	}

	toggleLock(key: ParamKey): void {
		const next: Partial<Record<ParamKey, boolean>> = { ...this.locks };
		if (next[key]) delete next[key];
		else next[key] = true;
		this.locks = next;
		store({ locks: Object.fromEntries(Object.keys(next).map((k) => [k, 1])) });
	}
}

export const sound = new Sound();
