// My speakers as stored in `agn.s` (`spk`, `spkOn`, `spkKeep`, `spkLock`, `spkModel`, `safeBass`), checked field by
// field. Specs typed by hand came from <input>s, so numbers may be strings.
import { asBoolean, asString, asStrings, isRecord } from '@agoldenhub/types';
import {
	DEFAULT_MODEL,
	LIMITED_KEYS,
	type LimitedKey,
	MODELS,
	NAME_MAX,
	NOTES_MAX,
	SOURCES_MAX
} from './presets.js';

export interface Speaker {
	id: string;
	name: string;
	kind: 'active' | 'passive' | null;
	/** total RMS watts for the pair */
	rms_w: number | null;
	rms_each: number | null;
	peak_w: number | null;
	low_hz: number | null;
	high_hz: number | null;
	woofer_in: number | null;
	tweeter_in: number | null;
	ohms: number | null;
	ported: boolean;
	confidence: 'high' | 'medium' | 'low' | null;
	notes: string;
	sources: string[];
	/** when it was added or looked up, ms */
	at: number;
	/** added by hand (no lookup) */
	manual: boolean;
	/** a number was changed by hand */
	edited: boolean;
}

/** a number, or a string holding one; anything else is null */
export function num(value: unknown): number | null {
	if (value === null || value === undefined || value === '') return null;
	const n =
		typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
	return Number.isFinite(n) ? n : null;
}

const CONFIDENCE = ['high', 'medium', 'low'] as const;

export function parseSpeaker(raw: unknown): Speaker | null {
	if (!isRecord(raw)) return null;
	const id = asString(raw.id);
	if (!id) return null;
	return {
		id,
		name: asString(raw.name).slice(0, NAME_MAX),
		kind: raw.kind === 'active' || raw.kind === 'passive' ? raw.kind : null,
		rms_w: num(raw.rms_w),
		rms_each: num(raw.rms_each),
		peak_w: num(raw.peak_w),
		low_hz: num(raw.low_hz),
		high_hz: num(raw.high_hz),
		woofer_in: num(raw.woofer_in),
		tweeter_in: num(raw.tweeter_in),
		ohms: num(raw.ohms),
		ported: raw.ported === true,
		confidence: CONFIDENCE.find((c) => c === raw.confidence) ?? null,
		notes: asString(raw.notes).slice(0, NOTES_MAX),
		sources: asStrings(raw.sources)
			.filter((url) => /^https?:\/\//.test(url))
			.slice(0, SOURCES_MAX),
		at: num(raw.at) ?? 0,
		manual: asBoolean(raw.manual),
		edited: asBoolean(raw.edited)
	};
}

export interface SpeakerSettings {
	speakers: Speaker[];
	/** the speakers in use */
	inUse: string | null;
	/** keep Randomize and Nudge inside what's safe */
	keepSafe: boolean;
	/** per setting: held at the safe line while speakers are in use */
	held: Record<LimitedKey, boolean>;
	model: string;
	/** keep the bass safe when no speakers are added */
	safeBass: boolean;
}

export function parseSpeakerSettings(stored: Readonly<Record<string, unknown>>): SpeakerSettings {
	const speakers = Array.isArray(stored.spk)
		? stored.spk.map(parseSpeaker).filter((s): s is Speaker => s !== null)
		: [];
	const on = asString(stored.spkOn);
	const lock = isRecord(stored.spkLock) ? stored.spkLock : {};
	return {
		speakers,
		inUse: speakers.some((s) => s.id === on) ? on : null,
		keepSafe: stored.spkKeep === true,
		held: Object.fromEntries(LIMITED_KEYS.map((key) => [key, lock[key] === true])) as Record<
			LimitedKey,
			boolean
		>,
		model: MODELS.find((m) => m.id === stored.spkModel)?.id ?? DEFAULT_MODEL,
		safeBass: stored.safeBass === true
	};
}
