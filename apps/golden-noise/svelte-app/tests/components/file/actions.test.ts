import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { codeOf } from '#lib/components/code/model.js';
import { cancel, make, show, soundLabel, writingProgress } from '#lib/components/file/actions.js';
import { making } from '#lib/components/file/making.svelte.js';
import { wavPlan } from '#lib/components/file/model.js';
import { MIN_FRAMES, SAMPLE_RATE, WAV_HEADER_BYTES } from '#lib/components/file/presets.js';
import { listen } from '#lib/components/listen/index.js';
import { DEFAULTS } from '#lib/components/sound/presets.js';
import { prefs, sound } from '#lib/state/index.js';
import type * as Model from '#lib/components/file/model.js';

// The MP3 encoder: the real lamejs, without the script tag lame.ts loads it with.
const lame = vi.hoisted(() => ({ fail: false, kbps: [] as number[] }));
vi.mock('#lib/components/file/lame.js', async () => {
	const { Mp3Encoder } = await import('@breezystack/lamejs');
	return {
		mp3Encoder: (kbps: number) => {
			lame.kbps.push(kbps);
			return lame.fail
				? Promise.reject(new Error('mp3'))
				: Promise.resolve(new Mp3Encoder(2, 44100, kbps));
		}
	};
});
// Whatever length is asked, the loop is the shortest one (about a second), so a test makes it at once.
vi.mock('#lib/components/file/model.js', async (importOriginal) => ({
	...(await importOriginal<typeof Model>()),
	totalFrames: () => 40
}));

type Call = readonly [name: string, args: Record<string, unknown>];
type Answers = Partial<Record<string, (args: Record<string, unknown>) => unknown>>;

/** the desktop app: answers by call name (an Error rejects), {} for the rest; remembers every call */
function desktop(answers: Answers = {}) {
	const calls: Call[] = [];
	window.HUBW = {
		call: (name, args) => {
			calls.push([name, args]);
			const answer = answers[name]?.(args) ?? {};
			return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
		}
	};
	return {
		calls,
		names: () => calls.map(([name]) => name),
		args: (name: string) => calls.filter(([n]) => n === name).map(([, args]) => args)
	};
}

const SAVED = { saveBegin: () => ({ path: '/music/chosen.wav' }) };

beforeEach(() => {
	making.busy = false;
	making.stopAsked = false;
	making.ending = false;
	making.progress = 0;
	making.phase = null;
	making.outcome = { kind: 'none' };
	lame.fail = false;
	lame.kbps = [];
	listen.playing = false;
	sound.set({ ...DEFAULTS });
	prefs.setHours(0.1);
	prefs.setFormat('wav');
});
afterEach(() => {
	delete window.HUBW;
	vi.restoreAllMocks();
});

test('a WAV is begun, its header written once, then its block written as many times as the length needs', async () => {
	const host = desktop(SAVED);
	await make();
	expect(host.names()).toEqual([
		'saveBegin',
		'saveAppend',
		'saveFlush',
		'saveAppend',
		'saveFlush',
		'saveEnd'
	]);
});

test('the WAV header goes first, flushed once; the block is flushed once per loop', async () => {
	const host = desktop(SAVED);
	await make();
	const [head, block] = host.args('saveAppend').map((args) => args.bytes);
	const plan = wavPlan(MIN_FRAMES);
	expect([head, block].map((bytes) => (bytes instanceof Uint8Array ? bytes.length : 0))).toEqual([
		WAV_HEADER_BYTES,
		plan.samples * 4
	]);
	expect(host.args('saveFlush')).toEqual([{ times: 1 }, { times: plan.loops }]);
});

test('a finished file is done: where it is, how long and how big', async () => {
	desktop({ ...SAVED, saveEnd: () => ({ path: '/music/written.wav' }) });
	await make();
	const plan = wavPlan(MIN_FRAMES);
	expect(making.outcome).toEqual({
		kind: 'done',
		path: '/music/written.wav',
		seconds: (plan.loops * plan.samples) / SAMPLE_RATE,
		bytes: WAV_HEADER_BYTES + plan.samples * 4 * plan.loops
	});
});

test('when the host names no path at the end, the one from the picker is shown', async () => {
	desktop(SAVED);
	await make();
	expect(making.outcome).toMatchObject({ kind: 'done', path: '/music/chosen.wav' });
});

test('the work is busy until the file is written, then everything is back at rest', async () => {
	let busyAtEnd = false;
	desktop({
		...SAVED,
		saveEnd: () => {
			busyAtEnd = making.busy;
			return {};
		}
	});
	await make();
	expect([busyAtEnd, making.busy, making.progress, making.phase]).toEqual([true, false, 0, null]);
});

test('the picker suggests the colour and the length as the file name', async () => {
	const host = desktop(SAVED);
	await make();
	expect(host.args('saveBegin')).toEqual([{ name: 'Brown noise 6min.wav', mime: 'audio/wav' }]);
});

test('a custom sound is named by its code', async () => {
	sound.set({ bass: 3 });
	const host = desktop(SAVED);
	await make();
	expect(host.args('saveBegin')[0]?.name).toBe(`${codeOf(sound.params)} noise 6min.wav`);
});

test('soundLabel is the colour of a named sound', () => {
	sound.set({ tilt: -3 });
	expect(soundLabel()).toBe('Pink');
});

test('soundLabel is the code of a custom sound', () => {
	sound.set({ width: 50 });
	expect(soundLabel()).toBe(codeOf(sound.params));
});

test('a closed picker writes nothing and leaves no outcome', async () => {
	const host = desktop({ saveBegin: () => ({ cancelled: true }) });
	await make();
	expect([host.names(), making.outcome, making.busy]).toEqual([
		['saveBegin'],
		{ kind: 'none' },
		false
	]);
});

test('a closed picker leaves the preview playing', async () => {
	listen.playing = true;
	desktop({ saveBegin: () => ({ cancelled: true }) });
	await make();
	expect(listen.playing).toBe(true);
});

test('listening stops once the place to write is chosen', async () => {
	listen.playing = true;
	const stop = vi.spyOn(listen.preview, 'stop');
	let playingAtBegin = false;
	desktop({
		saveBegin: () => {
			playingAtBegin = listen.playing;
			return { path: '/music/a.wav' };
		}
	});
	await make();
	expect([playingAtBegin, listen.playing, stop.mock.calls.length]).toEqual([true, false, 1]);
});

test('a host error code fails the file with that code', async () => {
	desktop({ ...SAVED, saveFlush: () => ({ error: 'full' }) });
	await make();
	expect(making.outcome).toEqual({ kind: 'failed', code: 'full' });
});

test('a failure after the picker deletes the half-written file', async () => {
	const host = desktop({ ...SAVED, saveAppend: () => new Error('write') });
	await make();
	expect([making.outcome, host.names().at(-1)]).toEqual([
		{ kind: 'failed', code: 'write' },
		'saveCancel'
	]);
});

test('a picker that fails to open has nothing to delete', async () => {
	const host = desktop({ saveBegin: () => ({ error: 'picker' }) });
	await make();
	expect([making.outcome, host.names()]).toEqual([
		{ kind: 'failed', code: 'picker' },
		['saveBegin']
	]);
});

test('Cancel while the noise is being made stops before anything is written', async () => {
	const host = desktop({
		saveBegin: () => {
			setTimeout(cancel, 0);
			return { path: '/music/a.wav' };
		}
	});
	await make();
	expect([making.outcome, host.names().includes('saveAppend'), host.names().at(-1)]).toEqual([
		{ kind: 'stopped' },
		false,
		'saveCancel'
	]);
});

test('Cancel while the file is written stops it, even when the host answers "stopped"', async () => {
	let cancelled = false;
	const host = desktop({
		...SAVED,
		saveAppend: () => {
			if (!cancelled) cancel();
			return cancelled ? { error: 'stopped' } : {};
		},
		saveFlush: () => (cancelled ? { error: 'stopped' } : {}),
		saveCancel: () => {
			cancelled = true;
			return {};
		}
	});
	await make();
	expect([making.outcome, host.names().includes('saveEnd')]).toEqual([{ kind: 'stopped' }, false]);
});

test('Cancel tells the host once, not twice', async () => {
	const host = desktop({
		saveBegin: () => {
			setTimeout(cancel, 0);
			return { path: '/music/a.wav' };
		}
	});
	await make();
	expect(host.names().filter((name) => name === 'saveCancel')).toHaveLength(1);
});

test('Cancel once the host is finishing the file is too late: the file is done, not deleted', async () => {
	const host = desktop({
		...SAVED,
		saveEnd: () => {
			cancel();
			return { path: '/music/chosen.wav' };
		}
	});
	await make();
	expect([making.outcome.kind, host.names().includes('saveCancel')]).toEqual(['done', false]);
});

test('a "stopped" answer from the host counts as stopped, not failed', async () => {
	desktop({ ...SAVED, saveFlush: () => ({ error: 'stopped' }) });
	await make();
	expect(making.outcome).toEqual({ kind: 'stopped' });
});

test('Cancel does nothing when no file is being made', () => {
	const host = desktop();
	cancel();
	expect([host.calls, making.stopAsked]).toEqual([[], false]);
});

test('a WAV over 4 GB is not begun', async () => {
	prefs.setHours(48);
	const host = desktop(SAVED);
	await make();
	expect([host.calls, making.outcome, making.busy]).toEqual([[], { kind: 'none' }, false]);
});

test('a second Create while one file is being made is ignored', async () => {
	const host = desktop(SAVED);
	await Promise.all([make(), make()]);
	expect(host.names().filter((name) => name === 'saveBegin')).toHaveLength(1);
});

test('a new file clears what came of the last one', async () => {
	making.outcome = { kind: 'failed', code: 'full' };
	let outcomeAtBegin: unknown;
	desktop({
		saveBegin: () => {
			outcomeAtBegin = making.outcome;
			return { cancelled: true };
		}
	});
	await make();
	expect(outcomeAtBegin).toEqual({ kind: 'none' });
});

test('an MP3 is encoded at its bit rate and written as one block, with no header', async () => {
	prefs.setFormat('mp3-192');
	const host = desktop({ saveBegin: () => ({ path: '/music/a.mp3' }) });
	await make();
	expect([lame.kbps, host.names()]).toEqual([
		[192],
		['saveBegin', 'saveAppend', 'saveFlush', 'saveEnd']
	]);
}, 30_000);

test('an MP3 is named .mp3 and its size is the block times the loops', async () => {
	prefs.setFormat('mp3-128');
	const host = desktop({ saveBegin: () => ({ path: '/music/a.mp3' }) });
	await make();
	const block = host.args('saveAppend')[0]?.bytes;
	const times = host.args('saveFlush')[0]?.times;
	expect([host.args('saveBegin')[0], making.outcome]).toEqual([
		{ name: 'Brown noise 6min.mp3', mime: 'audio/mpeg' },
		expect.objectContaining({
			kind: 'done',
			bytes: (block instanceof Uint8Array ? block.length : 0) * Number(times)
		})
	]);
}, 30_000);

test('an MP3 encoder that cannot load fails with "mp3" and deletes the begun file', async () => {
	lame.fail = true;
	prefs.setFormat('mp3-128');
	const host = desktop({ saveBegin: () => ({ path: '/music/a.mp3' }) });
	await make();
	expect([making.outcome, host.names()]).toEqual([
		{ kind: 'failed', code: 'mp3' },
		['saveBegin', 'saveCancel']
	]);
});

test('the host writing progress fills the last part of the bar while the file is written', async () => {
	let during: unknown;
	let flushes = 0;
	desktop({
		...SAVED,
		// the second flush writes the block (the first, the WAV header)
		saveFlush: () => {
			if (++flushes === 2) {
				writingProgress(50);
				during = [making.progress, making.phase];
			}
			return {};
		}
	});
	await make();
	expect(during).toEqual([0.925, { name: 'writing', pct: 50 }]);
});

test('writingProgress maps 0…100 % onto 0.85…1 of the bar', () => {
	making.busy = true;
	const bar = [0, 100].map((pct) => {
		writingProgress(pct);
		return making.progress;
	});
	expect(bar).toEqual([0.85, 1]);
});

test('writingProgress keeps the bar within 0.85…1 for odd percentages', () => {
	making.busy = true;
	const bar = [-20, 250].map((pct) => {
		writingProgress(pct);
		return making.progress;
	});
	expect(bar).toEqual([0.85, 1]);
});

test('writingProgress shows a whole percentage', () => {
	making.busy = true;
	writingProgress(33.6);
	expect(making.phase).toEqual({ name: 'writing', pct: 34 });
});

test('writingProgress is ignored when no file is being made', () => {
	writingProgress(50);
	expect([making.progress, making.phase]).toEqual([0, null]);
});

test('show asks the host to show the file in its folder', () => {
	const host = desktop();
	show();
	expect(host.names()).toEqual(['saveShow']);
});

test('show fails quietly without a host', async () => {
	const unhandled = vi.fn();
	process.on('unhandledRejection', unhandled);
	show();
	await new Promise((resolve) => setTimeout(resolve, 0));
	process.off('unhandledRejection', unhandled);
	expect(unhandled).not.toHaveBeenCalled();
});
