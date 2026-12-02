import type { DesktopHost } from '@agoldenhub/page';
import { isRecord } from '@agoldenhub/types';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { LIMITED_KEYS } from '#lib/components/speakers/presets.js';
import type { Speaker } from '#lib/components/speakers/saved.js';

// the speakers, the lookup, the key, the sound and the toast are singletons: each test loads fresh ones
const load = async () => {
	const actions = await import('#lib/components/speakers/actions.js');
	const { claudeKey } = await import('#lib/components/speakers/key.js');
	const { lookup } = await import('#lib/components/speakers/lookup.svelte.js');
	const { sound, speakers, toast, flush } = await import('#lib/state/index.js');
	sound.load();
	speakers.load();
	return { ...actions, claudeKey, lookup, sound, speakers, toast, flush };
};
/** loaded, with the key already read from the vault */
const loadWithKey = async () => {
	const loaded = await load();
	const key = loaded.claudeKey();
	await vi.waitFor(() => {
		expect(key.isLoaded).toBe(true);
	});
	return loaded;
};

const saved = (): Record<string, unknown> => {
	const value: unknown = JSON.parse(localStorage.getItem('agn.s') ?? '{}');
	return isRecord(value) ? value : {};
};

const speaker = (id: string, specs: Partial<Speaker> = {}): Speaker => ({
	id,
	name: `Speaker ${id}`,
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
	at: 1,
	manual: false,
	edited: false,
	...specs
});
const storeSpeakers = (list: Speaker[], inUse: string | null): void => {
	localStorage.setItem('agn.s', JSON.stringify({ spk: list, spkOn: inUse }));
};

/** Claude's answer, as the Messages API sends it */
const answer = (text: string, stopReason = 'end_turn') => ({
	stop_reason: stopReason,
	content: [{ type: 'text', text }]
});
const found = (specs: Record<string, unknown>) => answer(JSON.stringify({ found: true, ...specs }));

/** the desktop app: the vault holds sk-test, httpPost answers with `answers` in turn */
const desktop = (...answers: unknown[]) => {
	const queue = [...answers];
	const host = vi.fn<DesktopHost['call']>((name) => {
		if (name === 'vaultGet') return Promise.resolve({ value: 'sk-test' });
		if (name === 'httpPost')
			return Promise.resolve({ status: 200, body: JSON.stringify(queue.shift() ?? null) });
		return Promise.resolve({});
	});
	window.HUBW = { call: host };
	return host;
};
/** what each httpPost carried */
const posts = (host: ReturnType<typeof desktop>) =>
	host.mock.calls
		.filter(([name]) => name === 'httpPost')
		.map(([, args]) => {
			const headers = isRecord(args.headers) ? args.headers : {};
			const body: unknown = typeof args.body === 'string' ? JSON.parse(args.body) : null;
			return { url: args.url, headers, body: isRecord(body) ? body : {} };
		});

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});
afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('lookUp without a key asks for one and sends nothing', async () => {
	const { lookUp, lookup, claudeKey } = await load();
	const key = claudeKey();
	await vi.waitFor(() => {
		expect(key.isLoaded).toBe(true);
	});
	await lookUp('MEVOSTO DS19');
	expect(lookup.message).toBe(
		'Add your Claude API key in the Settings tab first (or use Add by hand).'
	);
	expect(lookup.busy).toBe(false);
});

test('lookUp of an empty name does nothing', async () => {
	const host = desktop();
	const { lookUp, lookup } = await loadWithKey();
	await lookUp('   ');
	expect(posts(host)).toEqual([]);
	expect(lookup.message).toBe('');
});

test('lookUp sends the key and asks with web search, through the host', async () => {
	const host = desktop(found({ name: 'MEVOSTO DS19' }));
	const { lookUp } = await loadWithKey();
	await lookUp('MEVOSTO DS19');
	const [post] = posts(host);
	expect(post?.url).toBe('https://api.anthropic.com/v1/messages');
	expect(post?.headers['x-api-key']).toBe('sk-test');
	expect(post?.body.model).toBe('claude-haiku-5-5');
	expect(post?.body.tools).toEqual([
		expect.objectContaining({ type: 'web_search_20250305', name: 'web_search' })
	]);
});

test('in a plain browser the page sends the lookup itself, with the key kept in agn.s', async () => {
	localStorage.setItem('agn.s', JSON.stringify({ spkKey: 'sk-test' }));
	const fetch = vi.fn<typeof globalThis.fetch>(() =>
		Promise.resolve(Response.json(found({ name: 'MEVOSTO DS19' })))
	);
	vi.stubGlobal('fetch', fetch);
	try {
		const { lookUp, speakers } = await loadWithKey();
		await lookUp('MEVOSTO DS19');
		expect(fetch).toHaveBeenCalledOnce();
		const [url, init] = fetch.mock.calls[0] ?? [];
		expect(url).toBe('https://api.anthropic.com/v1/messages');
		expect(new Headers(init?.headers).get('x-api-key')).toBe('sk-test');
		expect(speakers.list).toEqual([expect.objectContaining({ name: 'MEVOSTO DS19' })]);
	} finally {
		vi.unstubAllGlobals();
	}
});

test('lookUp asks with the model chosen in Settings', async () => {
	const host = desktop(found({ name: 'MEVOSTO DS19' }));
	const { lookUp, speakers } = await loadWithKey();
	speakers.setModel('claude-opus-5-5');
	await lookUp('MEVOSTO DS19');
	expect(posts(host)[0]?.body.model).toBe('claude-opus-5-5');
});

test('a paused search is handed back, and the second request carries its content', async () => {
	const pausedContent = [{ type: 'server_tool_use', id: 'srv_1', name: 'web_search' }];
	const host = desktop(
		{ stop_reason: 'pause_turn', content: pausedContent },
		found({ name: 'MEVOSTO DS19' })
	);
	const { lookUp, speakers } = await loadWithKey();
	await lookUp('MEVOSTO DS19');
	const sent = posts(host);
	expect(sent).toHaveLength(2);
	expect(sent[1]?.body.messages).toEqual([
		expect.objectContaining({ role: 'user' }),
		{ role: 'assistant', content: pausedContent }
	]);
	expect(speakers.list).toHaveLength(1);
});

test('found speakers are added, used, and the name field cleared', async () => {
	desktop(found({ name: 'MEVOSTO DS19', low_hz: 60, woofer_in: 4 }));
	const { lookUp, lookup, speakers } = await loadWithKey();
	lookup.name = 'mevosto ds19';
	await lookUp('mevosto ds19', undefined, () => 1000);
	expect(speakers.list).toEqual([
		expect.objectContaining({ id: (1000).toString(36), name: 'MEVOSTO DS19', low_hz: 60 })
	]);
	expect(speakers.inUseId).toBe((1000).toString(36));
	expect(lookup.name).toBe('');
	expect(lookup.message).toMatch(/^Found MEVOSTO DS19\./);
	expect(lookup.busy).toBe(false);
});

test('found:false says no specs were found for the name asked', async () => {
	desktop(answer('{"found": false}'));
	const { lookUp, lookup, speakers } = await loadWithKey();
	await lookUp(' Nonexistent 3000 ');
	expect(lookup.message).toBe(
		'No specs were found for “Nonexistent 3000”. Check the brand and model, or add them by hand.'
	);
	expect(speakers.list).toEqual([]);
});

test('an answer with no JSON in it says it couldn’t be read', async () => {
	desktop(answer('Sorry, I could not search today.'));
	const { lookUp, lookup, speakers } = await loadWithKey();
	await lookUp('MEVOSTO DS19');
	expect(lookup.message).toBe("Claude's answer couldn't be read. Try again, or add them by hand.");
	expect(speakers.list).toEqual([]);
});

test('a refused key shows Claude’s reason', async () => {
	const host = vi.fn<DesktopHost['call']>((name) =>
		Promise.resolve(name === 'vaultGet' ? { value: 'sk-test' } : { status: 401, body: '{}' })
	);
	window.HUBW = { call: host };
	const { lookUp, lookup } = await loadWithKey();
	await lookUp('MEVOSTO DS19');
	expect(lookup.message).toBe("That Claude API key isn't accepted. Check it in Settings → Claude.");
	expect(lookup.busy).toBe(false);
});

describe('Claude’s errors in the page’s language', () => {
	afterEach(() => {
		document.documentElement.lang = '';
	});
	/** the desktop app, the vault holding a key, Claude answering `status` with `body` */
	const refusing = (status: number, body: unknown = {}) => {
		window.HUBW = {
			call: (name) =>
				Promise.resolve(
					name === 'vaultGet' ? { value: 'sk-test' } : { status, body: JSON.stringify(body) }
				)
		};
	};

	test.each([
		[401, {}, "Cette clé d'API Claude n'est pas acceptée. Vérifiez-la dans Réglages → Claude."],
		[529, {}, 'Claude est occupé en ce moment. Réessayez dans une minute.'],
		[500, null, "Claude n'a pas pu répondre (500)."],
		[400, { error: { message: 'bad model' } }, "Claude n'a pas pu répondre : bad model"]
	])('in French, status %d', async (status, body, message) => {
		document.documentElement.lang = 'fr';
		refusing(status, body);
		const { lookUp, lookup } = await loadWithKey();
		await lookUp('MEVOSTO DS19');
		expect(lookup.message).toBe(message);
	});

	test('in English, an API reason reads as before', async () => {
		refusing(400, { error: { message: 'bad model' } });
		const { lookUp, lookup } = await loadWithKey();
		await lookUp('MEVOSTO DS19');
		expect(lookup.message).toBe('bad model');
	});

	test('no connection, in French', async () => {
		document.documentElement.lang = 'fr';
		window.HUBW = {
			call: (name) =>
				name === 'vaultGet'
					? Promise.resolve({ value: 'sk-test' })
					: Promise.reject(new Error('gone'))
		};
		const { lookUp, lookup } = await loadWithKey();
		await lookUp('MEVOSTO DS19');
		expect(lookup.message).toBe('Impossible de joindre Claude. Vérifiez la connexion internet.');
	});
});

test('"Look up again" replaces the same speakers, leaving the ones in use alone', async () => {
	const old = speaker('b', { name: 'MEVOSTO DS19' });
	storeSpeakers([speaker('a'), old], 'a');
	desktop(found({ name: 'MEVOSTO DS19', low_hz: 55 }));
	const { lookUp, speakers } = await loadWithKey();
	await lookUp(old.name, old);
	expect(speakers.list.map((s) => s.id)).toEqual(['a', 'b']);
	expect(speakers.list[1]).toMatchObject({ id: 'b', low_hz: 55 });
	expect(speakers.inUseId).toBe('a');
});

test('"Look up again" on speakers removed while Claude answers doesn’t bring them back', async () => {
	const old = speaker('b', { name: 'MEVOSTO DS19' });
	storeSpeakers([speaker('a'), old], 'a');
	/** Claude's answer, held back until the speakers are removed */
	const held: { answer?: () => void } = {};
	window.HUBW = {
		call: (name) => {
			if (name === 'vaultGet') return Promise.resolve({ value: 'sk-test' });
			if (name !== 'httpPost') return Promise.resolve({});
			const body = JSON.stringify(found({ name: 'MEVOSTO DS19', low_hz: 55 }));
			return new Promise((resolve) => {
				held.answer = () => {
					resolve({ status: 200, body });
				};
			});
		}
	};
	const { lookUp, remove, speakers } = await loadWithKey();
	const looking = lookUp(old.name, old);
	await vi.waitFor(() => {
		expect(held.answer).toBeDefined();
	});
	remove('b');
	held.answer?.();
	await looking;
	expect(speakers.list.map((s) => s.id)).toEqual(['a']);
});

test('addByHand without a name asks for one', async () => {
	const { addByHand, lookup, speakers } = await load();
	addByHand('  ');
	expect(lookup.message).toBe('Type the brand and model first.');
	expect(speakers.list).toEqual([]);
});

test('addByHand adds the speakers by hand, uses them and opens their specs', async () => {
	const { addByHand, lookup, speakers } = await load();
	lookup.name = 'My shelf speakers';
	addByHand('  My shelf speakers ', () => 2000);
	const id = (2000).toString(36);
	expect(speakers.list).toEqual([
		expect.objectContaining({ id, name: 'My shelf speakers', manual: true, low_hz: null })
	]);
	expect(speakers.inUseId).toBe(id);
	expect(lookup.editing).toBe(id);
	expect(lookup.name).toBe('');
	expect(lookup.message).toMatch(/^Added\./);
});

test('addByHand keeps at most 80 characters of the name', async () => {
	const { addByHand, speakers } = await load();
	addByHand('x'.repeat(90));
	expect(speakers.list[0]?.name).toBe('x'.repeat(80));
});

test('editSpec reads the number from the text and marks the speakers edited', async () => {
	storeSpeakers([speaker('a')], 'a');
	const { editSpec, speakers } = await load();
	editSpec(speaker('a'), 'low_hz', '45');
	expect(speakers.list[0]).toMatchObject({ low_hz: 45, edited: true });
});

test('editSpec with an empty field clears that spec', async () => {
	const old = speaker('a', { woofer_in: 5 });
	storeSpeakers([old], 'a');
	const { editSpec, speakers } = await load();
	editSpec(old, 'woofer_in', '');
	expect(speakers.list[0]?.woofer_in).toBeNull();
});

test('editSpec of the total power forgets the per-speaker power', async () => {
	const old = speaker('a', { rms_w: 40, rms_each: 20 });
	storeSpeakers([old], 'a');
	const { editSpec, speakers } = await load();
	editSpec(old, 'rms_w', '60');
	expect(speakers.list[0]).toMatchObject({ rms_w: 60, rms_each: null });
});

test('editSpec of another spec keeps the per-speaker power', async () => {
	const old = speaker('a', { rms_w: 40, rms_each: 20 });
	storeSpeakers([old], 'a');
	const { editSpec, speakers } = await load();
	editSpec(old, 'high_hz', '18000');
	expect(speakers.list[0]).toMatchObject({ rms_each: 20, high_hz: 18000 });
});

test('editSpec doesn’t change which speakers are in use', async () => {
	storeSpeakers([speaker('a'), speaker('b')], 'a');
	const { editSpec, speakers } = await load();
	editSpec(speaker('b'), 'low_hz', '50');
	expect(speakers.inUseId).toBe('a');
});

test('use puts these speakers in use and saves it', async () => {
	storeSpeakers([speaker('a'), speaker('b')], 'a');
	const { use, speakers, flush } = await load();
	use('b');
	flush();
	expect(speakers.inUseId).toBe('b');
	expect(saved().spkOn).toBe('b');
});

test('remove takes the speakers out; the next ones come into use', async () => {
	storeSpeakers([speaker('a'), speaker('b')], 'a');
	const { remove, speakers } = await load();
	remove('a');
	expect(speakers.list.map((s) => s.id)).toEqual(['b']);
	expect(speakers.inUseId).toBe('b');
});

test('removing the speakers being edited closes their specs', async () => {
	storeSpeakers([speaker('a')], 'a');
	const { remove, lookup } = await load();
	lookup.editing = 'a';
	remove('a');
	expect(lookup.editing).toBeNull();
});

test('setHold locks one setting to the safe range and says so', async () => {
	const { setHold, speakers, toast } = await load();
	setHold('bass', true);
	expect(speakers.holds.bass).toBe(true);
	expect(toast.message).toBe('Bass locked to the safe range');
});

test('setHold off unlocks it and says so', async () => {
	const { setHold, speakers, toast } = await load();
	setHold('bass', true);
	setHold('bass', false);
	expect(speakers.holds.bass).toBe(false);
	expect(toast.message).toBe('Bass unlocked');
});

test('a hold switched on brings the sound back inside the speakers’ safe line', async () => {
	storeSpeakers([speaker('a', { woofer_in: 4 })], 'a');
	const { setHold, sound } = await load();
	sound.set({ bass: 12 });
	setHold('bass', true);
	expect(sound.params.bass).toBe(3);
});

test('Lock all switches every hold on (the released app switched them all off)', async () => {
	const { setAllHolds, speakers, toast, flush } = await load();
	setAllHolds(true);
	flush();
	expect(LIMITED_KEYS.every((key) => speakers.holds[key])).toBe(true);
	expect(saved().spkLock).toEqual(Object.fromEntries(LIMITED_KEYS.map((key) => [key, true])));
	expect(toast.message).toBe('All locked to the safe range');
});

test('Unlock all switches every hold off', async () => {
	const { setAllHolds, speakers, toast } = await load();
	setAllHolds(true);
	setAllHolds(false);
	expect(LIMITED_KEYS.some((key) => speakers.holds[key])).toBe(false);
	expect(toast.message).toBe('All unlocked');
});

test('"Look up again" leaves what is typed in the name field alone', async () => {
	const old = speaker('b', { name: 'MEVOSTO DS19' });
	storeSpeakers([old], 'b');
	desktop(found({ name: 'MEVOSTO DS19' }));
	const { lookUp, lookup } = await loadWithKey();
	lookup.name = 'Another pair';
	await lookUp(old.name, old);
	expect(lookup.name).toBe('Another pair');
});
