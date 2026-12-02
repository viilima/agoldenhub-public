// The saved settings (`agoldenfinder:opt`, one JSON object, the released app's shape), checked field by field: a field
// that is missing or of the wrong type takes its default. Fields this version doesn't know (the released app's `ai`)
// are kept as they are, so going back to an older version still finds them.
import { isRecord } from '@agoldenhub/types';
import {
	DEFAULT_OPTIONS,
	DEPTH_IDS,
	ENGINE_IDS,
	type EngineId,
	type Options,
	SORTS
} from './data.js';

const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
	list.find((x) => x === v) ?? fallback;

export function parseOptions(raw: unknown): Options {
	const r = isRecord(raw) ? raw : {};
	const d = DEFAULT_OPTIONS;
	const engines = isRecord(r.eng) ? r.eng : {};
	const eng = Object.fromEntries(
		ENGINE_IDS.map((id) => [id, bool(engines[id], d.eng[id])])
	) as Record<EngineId, boolean>;
	return {
		pages: bool(r.pages, d.pages),
		loose: bool(r.loose, d.loose),
		small: bool(r.small, d.small),
		auto: bool(r.auto, d.auto),
		save: bool(r.save, d.save),
		hist: bool(r.hist, d.hist),
		depth: oneOf(DEPTH_IDS, r.depth, d.depth),
		sort: oneOf(SORTS, r.sort, d.sort),
		eng
	};
}

/** what is written: the fields this version doesn't know, then the settings */
export function toSaved(options: Options, kept: unknown): Record<string, unknown> {
	return { ...(isRecord(kept) ? kept : {}), ...options, eng: { ...options.eng } };
}
