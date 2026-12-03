// My speakers as stored in `agn.s` (`spk`, `spkOn`, `spkKeep`, `spkLock`, `spkModel`, `safeBass`), checked field by
// field. Specs typed by hand came from <input>s, so numbers may be strings.
import {
	type Saved,
	savedBoolean,
	savedFrom,
	savedList,
	savedObject,
	savedRecord,
	savedText,
	savedTrue
} from '@agoldenhub/page';
import { asStrings, isRecord } from '@agoldenhub/types';
import * as v from 'valibot';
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

const Num: Saved<number | null> = savedFrom(num, null);
const clipped = (max: number): Saved<string> =>
	v.fallback(
		v.pipe(
			savedText(),
			v.transform((text) => text.slice(0, max))
		),
		''
	);

const SpeakerSchema: Saved<Speaker> = v.pipe(
	savedRecord,
	v.object({
		id: v.pipe(v.string(), v.nonEmpty()),
		name: clipped(NAME_MAX),
		kind: savedFrom((kind) => (kind === 'active' || kind === 'passive' ? kind : null), null),
		rms_w: Num,
		rms_each: Num,
		peak_w: Num,
		low_hz: Num,
		high_hz: Num,
		woofer_in: Num,
		tweeter_in: Num,
		ohms: Num,
		ported: savedTrue,
		confidence: savedFrom((c) => CONFIDENCE.find((level) => level === c) ?? null, null),
		notes: clipped(NOTES_MAX),
		sources: savedFrom(
			(sources) =>
				asStrings(sources)
					.filter((url) => /^https?:\/\//.test(url))
					.slice(0, SOURCES_MAX),
			() => []
		),
		at: savedFrom((at) => num(at) ?? 0, 0),
		manual: savedBoolean(),
		edited: savedBoolean()
	})
);

export function parseSpeaker(raw: unknown): Speaker | null {
	const speaker = v.safeParse(SpeakerSchema, raw);
	return speaker.success ? speaker.output : null;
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

const SettingsSchema: Saved<SpeakerSettings> = v.pipe(
	savedObject({
		spk: savedList(SpeakerSchema),
		spkOn: savedText(),
		spkKeep: savedTrue,
		spkLock: savedFrom<Record<string, unknown>>(
			(lock) => (isRecord(lock) ? lock : {}),
			() => ({})
		),
		spkModel: savedFrom(
			(model) => MODELS.find((m) => m.id === model)?.id ?? DEFAULT_MODEL,
			DEFAULT_MODEL
		),
		safeBass: savedTrue
	}),
	v.transform(({ spk, spkOn, spkKeep, spkLock, spkModel, safeBass }) => ({
		speakers: spk,
		inUse: spk.some((s) => s.id === spkOn) ? spkOn : null,
		keepSafe: spkKeep,
		held: Object.fromEntries(LIMITED_KEYS.map((key) => [key, spkLock[key] === true])) as Record<
			LimitedKey,
			boolean
		>,
		model: spkModel,
		safeBass
	}))
);

export const parseSpeakerSettings = (stored: Readonly<Record<string, unknown>>): SpeakerSettings =>
	v.parse(SettingsSchema, stored);
