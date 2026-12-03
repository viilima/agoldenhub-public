// My speakers: look them up with Claude (through the host), add them by hand, use, edit, remove; the holds.
import { claude, ClaudeError, type ClaudeTransport, fetchTransport } from '@agoldenhub/page';
import { asNumber, asString, errorMessage, isKeyOf, isRecord } from '@agoldenhub/types';
import { call, hasHost } from '#lib/bridge.js';
import { holdToSpeakers } from '#lib/components/sound/index.js';
import { speakers, toast } from '#lib/state/index.js';
import { claudeKey } from './key.js';
import { contentOf, MAX_TURNS, paused, question, readAnswer, request } from './lookup.js';
import { lookup } from './lookup.svelte.js';
import { type LimitedKey, NAME_MAX } from './presets.js';
import { num, type Speaker } from './saved.js';
import { texts } from './texts.js';

/**
 * The host sends the request, with the key only it holds (a page opened from disk can't always reach the API, and the
 * key never comes to the page). Its refusals: no-key (the host has none after all), network (no connection: rejects,
 * as fetch does, so it reads as offline), anything else as an HTTP-like failure with the host's code as the reason.
 */
const throughHost: ClaudeTransport = async ({ body }) => {
	const answer = await call('claude', { request: JSON.parse(body) as unknown });
	if (!isRecord(answer)) return { status: 0, body: null };
	const error = asString(answer.error);
	if (error === 'network') throw new Error('network');
	if (error === 'no-key') return { status: 401, body: null };
	if (error) return { status: 0, body: { error: { message: error } } };
	return { status: asNumber(answer.status), body: answer.answer ?? null };
};

const newId = (now: number): string => now.toString(36);

/** why the lookup failed, in this page's language (Claude's errors by their code) */
function failure(error: unknown): string {
	if (!(error instanceof ClaudeError)) return errorMessage(error);
	const { code, reason } = error;
	if (isKeyOf(texts.claudeErrors, code)) return texts.claudeErrors[code];
	return reason ? texts.claudeReason + reason : texts.claudeFailed(code.replace(/^http:/, ''));
}

/** looks `name` up on the web (into an existing speaker: "Look up again") */
export async function lookUp(
	name: string,
	into?: Speaker,
	now: () => number = Date.now
): Promise<void> {
	const asked = name.trim();
	if (!asked || lookup.busy) return;
	const key = claudeKey();
	if (!key.has) {
		lookup.message = texts.needKey;
		return;
	}
	lookup.busy = true;
	lookup.message = texts.looking(asked);
	try {
		const ai = claude({ key, transport: hasHost() ? throughHost : fetchTransport });
		const messages: unknown[] = [{ role: 'user', content: question(asked) }];
		let raw: unknown = null;
		for (let turn = 0; turn < MAX_TURNS; turn++) {
			raw = (await ai.ask('agoldennoise', request(speakers.model, messages))).raw;
			if (!paused(raw)) break;
			// a long search turn: hand it back unchanged and let it finish
			messages.push({ role: 'assistant', content: contentOf(raw) });
		}
		const reading = readAnswer(raw, asked, now());
		if (!reading.ok) {
			lookup.message = reading.why === 'not-found' ? texts.notFound(asked) : texts.unreadable;
			return;
		}
		if (into && !speakers.list.some((s) => s.id === into.id)) {
			// removed while Claude was answering: don't bring them back
			lookup.message = '';
			return;
		}
		const speaker: Speaker = { ...reading.found, id: into?.id ?? newId(now()) };
		speakers.put(speaker, !into);
		if (!into) lookup.name = '';
		lookup.message = texts.found(speaker.name);
		holdToSpeakers();
	} catch (error) {
		lookup.message = failure(error);
	} finally {
		lookup.busy = false;
	}
}

export function addByHand(name: string, now: () => number = Date.now): void {
	const clean = name.trim().slice(0, NAME_MAX);
	if (!clean) {
		lookup.message = texts.typeFirst;
		return;
	}
	const at = now();
	const speaker: Speaker = {
		id: newId(at),
		name: clean,
		kind: null,
		rms_w: null,
		rms_each: null,
		peak_w: null,
		low_hz: null,
		high_hz: null,
		woofer_in: null,
		tweeter_in: null,
		ohms: null,
		ported: false,
		confidence: null,
		notes: '',
		sources: [],
		at,
		manual: true,
		edited: false
	};
	speakers.put(speaker, true);
	lookup.editing = speaker.id;
	lookup.name = '';
	lookup.message = texts.added;
	holdToSpeakers();
}

export type SpecField = 'low_hz' | 'high_hz' | 'rms_w' | 'woofer_in';

/** a spec typed by hand ('' clears it); changing the total power forgets the per-speaker figure */
export function editSpec(speaker: Speaker, field: SpecField, typed: string): void {
	speakers.put(
		{
			...speaker,
			[field]: num(typed),
			...(field === 'rms_w' ? { rms_each: null } : {}),
			edited: true
		},
		false
	);
	holdToSpeakers();
}

export function use(id: string): void {
	speakers.use(id);
	holdToSpeakers();
}

export function remove(id: string): void {
	speakers.remove(id);
	if (lookup.editing === id) lookup.editing = null;
	holdToSpeakers();
}

export function toggleEditing(id: string): void {
	lookup.editing = lookup.editing === id ? null : id;
}

export function setHold(key: LimitedKey, on: boolean): void {
	speakers.setHold(key, on);
	holdToSpeakers();
	toast.show(texts.limitNames[key] + (on ? texts.held : texts.freed));
}

/** Lock all / Unlock all (the released app's Lock all unlocked everything instead: fixed) */
export function setAllHolds(on: boolean): void {
	speakers.setAllHolds(on);
	holdToSpeakers();
	toast.show(on ? texts.allHeld : texts.noneHeld);
}
