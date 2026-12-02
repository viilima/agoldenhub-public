// The speaker lookup: the question to Claude (with web search) and reading its answer into a Speaker. Pure; sending
// it is actions.ts's job.
import { asString, isRecord } from '@agoldenhub/types';
import { NAME_MAX, NOTES_MAX, SOURCES_MAX } from './presets.js';
import { num, type Speaker } from './saved.js';

const MAX_TOKENS = 2000;
const SEARCHES = 5;
/** a long search can pause; its turn is handed back this many times at most */
export const MAX_TURNS = 4;

export function question(name: string): string {
	return [
		`Find the manufacturer specifications of these loudspeakers: ${name}.`,
		"Search the web (the maker's page, the manual, big shop listings). Then answer with ONLY one JSON object, nothing before or after it:",
		'{"found": true or false, "name": "brand and model as the maker writes it", "kind": "active" or "passive", "rms_w": total RMS/continuous watts for the pair, "rms_each": RMS watts per speaker, "peak_w": peak watts, "low_hz": lowest frequency of the stated frequency response, "high_hz": highest, "woofer_in": woofer diameter in inches, "tweeter_in": tweeter diameter in inches, "ohms": impedance, "sensitivity_db": number, "ported": true or false, "confidence": "high", "medium" or "low", "notes": "one short sentence on anything uncertain or conflicting", "sources": ["url", ...]}',
		"Use null for anything you could not find stated for this exact model: never guess or use typical values. Numbers only, no units. If sources disagree, use the manufacturer's figure and say so in notes. If you can't find this model at all, set found to false."
	].join('\n');
}

/** one Messages API request body */
export function request(model: string, messages: readonly unknown[]): Record<string, unknown> {
	return {
		model,
		max_tokens: MAX_TOKENS,
		messages,
		tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: SEARCHES }]
	};
}

export type Reading =
	| { readonly ok: true; readonly found: Omit<Speaker, 'id'> }
	| { readonly ok: false; readonly why: 'unreadable' | 'not-found' };

const blocks = (answer: unknown): unknown[] =>
	isRecord(answer) && Array.isArray(answer.content) ? answer.content : [];

/** the answer paused mid-search: hand its content back and ask again */
export const paused = (answer: unknown): boolean =>
	isRecord(answer) && answer.stop_reason === 'pause_turn';

export const contentOf = (answer: unknown): unknown[] => blocks(answer);

/** Reads Claude's answer: the JSON in its text, and the pages it cited. */
export function readAnswer(answer: unknown, asked: string, now: number): Reading {
	const content = blocks(answer);
	const text = content
		.map((block) => (isRecord(block) && block.type === 'text' ? asString(block.text) : ''))
		.join('');
	const json = /\{[\s\S]*\}/.exec(text.replace(/```json|```/g, ''));
	let parsed: unknown = null;
	try {
		parsed = JSON.parse(json?.[0] ?? '');
	} catch {}
	if (!isRecord(parsed)) return { ok: false, why: 'unreadable' };
	if (parsed.found === false) return { ok: false, why: 'not-found' };
	const cited = content.flatMap((block) =>
		isRecord(block) && Array.isArray(block.citations)
			? block.citations.map((c) => (isRecord(c) ? asString(c.url) : ''))
			: []
	);
	const given = Array.isArray(parsed.sources) ? parsed.sources.map((u) => asString(u)) : [];
	const sources = [...given, ...cited]
		.filter((url, i, all) => /^https?:\/\//.test(url) && all.indexOf(url) === i)
		.slice(0, SOURCES_MAX);
	const rmsW = num(parsed.rms_w);
	const rmsEach = num(parsed.rms_each);
	const confidence = parsed.confidence;
	return {
		ok: true,
		found: {
			name: (asString(parsed.name) || asked).slice(0, NAME_MAX),
			kind: parsed.kind === 'passive' ? 'passive' : parsed.kind === 'active' ? 'active' : null,
			rms_w: rmsW ?? (rmsEach ? rmsEach * 2 : null),
			rms_each: rmsEach,
			peak_w: num(parsed.peak_w),
			low_hz: num(parsed.low_hz),
			high_hz: num(parsed.high_hz),
			woofer_in: num(parsed.woofer_in),
			tweeter_in: num(parsed.tweeter_in),
			ohms: num(parsed.ohms),
			ported: parsed.ported === true,
			confidence:
				confidence === 'high' || confidence === 'medium' || confidence === 'low'
					? confidence
					: null,
			notes: asString(parsed.notes).slice(0, NOTES_MAX),
			sources,
			at: now,
			manual: false,
			edited: false
		}
	};
}
