// The search settings while the page runs, saved whole in `agoldenfinder:opt` at each change.
import { readJson, writeJson } from '@agoldenhub/page';
import {
	DEFAULT_OPTIONS,
	type DepthId,
	type EngineId,
	ENGINE_IDS,
	OPTIONS_KEY,
	type Options,
	type Sort,
	type Switch
} from './data.js';
import { parseOptions, toSaved } from './saved.js';

class SearchOptions {
	current = $state<Options>(structuredClone(DEFAULT_OPTIONS));

	/** Reads the saved settings (once, before the first render). */
	load(): void {
		this.current = parseOptions(readJson(OPTIONS_KEY));
	}

	#save(): void {
		writeJson(OPTIONS_KEY, toSaved($state.snapshot(this.current), readJson(OPTIONS_KEY)));
	}

	set(key: Switch, on: boolean): void {
		this.current[key] = on;
		this.#save();
	}

	setEngine(id: EngineId, on: boolean): void {
		this.current.eng[id] = on;
		this.#save();
	}

	setDepth(depth: DepthId): void {
		this.current.depth = depth;
		this.#save();
	}

	setSort(sort: Sort): void {
		this.current.sort = sort;
		this.#save();
	}

	/** the engines switched on, in Settings' order */
	get engines(): EngineId[] {
		return ENGINE_IDS.filter((id) => this.current.eng[id]);
	}
}

export const options = new SearchOptions();
