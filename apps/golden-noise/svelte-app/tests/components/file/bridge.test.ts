import { afterEach, expect, test } from 'vitest';
import { NO_HOST, onCallDone } from '#lib/bridge.js';
import {
	base64,
	saveAppend,
	saveBegin,
	saveCancel,
	saveEnd,
	saveFlush,
	saveShow
} from '#lib/components/file/bridge.js';

const DESKTOP_PIECE = 4 << 20;
const ANDROID_PIECE = 768 * 1024;

type Answer = (name: string, args: Record<string, unknown>) => unknown;

/** the desktop app, answering each call with `answer` (an Error rejects) and remembering what it was asked */
function desktop(answer: Answer = () => ({})) {
	const calls: [string, Record<string, unknown>][] = [];
	window.HUBW = {
		call: (name, args) => {
			calls.push([name, args]);
			const result = answer(name, args);
			return result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
		}
	};
	return calls;
}

/** the Android app, answering every call with {} a moment later through hubDone */
function android() {
	const calls: [string, unknown][] = [];
	window.HUBA = {
		call: (name, args, id) => {
			calls.push([name, JSON.parse(args)]);
			queueMicrotask(() => {
				onCallDone(id, true, '{}');
			});
		}
	};
	return calls;
}

/** what btoa gives, one character at a time */
const reference = (bytes: Uint8Array): string => {
	let text = '';
	for (const byte of bytes) text += String.fromCharCode(byte);
	return btoa(text);
};

const pattern = (length: number): Uint8Array =>
	Uint8Array.from({ length }, (_, i) => (i * 7) & 0xff);

afterEach(() => {
	delete window.HUBW;
	delete window.HUBA;
});

test('base64 of a few bytes is what btoa gives', () => {
	expect(base64(new Uint8Array([0, 1, 127, 128, 255]))).toBe(btoa('\x00\x01\x7f\x80\xff'));
});

test('base64 of nothing is empty', () => {
	expect(base64(new Uint8Array())).toBe('');
});

test('base64 of a block longer than one 0x8000 slice is the same as all of it at once', () => {
	const bytes = pattern(0x8000 * 2 + 5);
	expect(base64(bytes)).toBe(reference(bytes));
});

test('saveBegin asks the host for the file with its name and type', async () => {
	const calls = desktop(() => ({ path: '/music/Brown noise 12h.mp3' }));
	await saveBegin('Brown noise 12h.mp3', 'audio/mpeg');
	expect(calls).toEqual([['saveBegin', { name: 'Brown noise 12h.mp3', mime: 'audio/mpeg' }]]);
});

test('saveBegin gives the path the host chose', async () => {
	desktop(() => ({ path: '/music/Brown noise 12h.mp3' }));
	expect(await saveBegin('Brown noise 12h.mp3', 'audio/mpeg')).toEqual({
		cancelled: false,
		path: '/music/Brown noise 12h.mp3'
	});
});

test('saveBegin says cancelled when the picker was closed', async () => {
	desktop(() => ({ cancelled: true }));
	expect(await saveBegin('a.mp3', 'audio/mpeg')).toEqual({ cancelled: true });
});

test('saveBegin falls back to the name when the host gives no path', async () => {
	desktop(() => ({}));
	expect(await saveBegin('a.mp3', 'audio/mpeg')).toEqual({ cancelled: false, path: 'a.mp3' });
});

test('saveBegin fails with the host error code', async () => {
	desktop(() => ({ error: 'picker' }));
	await expect(saveBegin('a.mp3', 'audio/mpeg')).rejects.toThrow('picker');
});

test('saveAppend gives the desktop app bytes in pieces of at most 4 MB', async () => {
	const calls = desktop();
	const bytes = new Uint8Array(DESKTOP_PIECE * 2 + 1);
	await saveAppend(bytes);
	// [call, where the piece starts in the block, its length]: views of the block, not copies
	const pieces = calls.map(([name, { bytes: piece }]) =>
		piece instanceof Uint8Array && piece.buffer === bytes.buffer
			? [name, piece.byteOffset, piece.length]
			: [name, piece]
	);
	expect(pieces).toEqual([
		['saveAppend', 0, DESKTOP_PIECE],
		['saveAppend', DESKTOP_PIECE, DESKTOP_PIECE],
		['saveAppend', DESKTOP_PIECE * 2, 1]
	]);
});

test('saveAppend sends a short block to the desktop app in one piece', async () => {
	const calls = desktop();
	await saveAppend(pattern(100));
	expect(calls).toHaveLength(1);
});

test('saveAppend of nothing calls nothing', async () => {
	const calls = desktop();
	await saveAppend(new Uint8Array());
	expect(calls).toEqual([]);
});

test('saveAppend gives the Android app base64 text of at most 768 kB of bytes per piece', async () => {
	const calls = android();
	const bytes = pattern(ANDROID_PIECE * 2 + 10);
	await saveAppend(bytes);
	expect(calls).toEqual([
		['saveAppend', { b64: reference(bytes.subarray(0, ANDROID_PIECE)) }],
		['saveAppend', { b64: reference(bytes.subarray(ANDROID_PIECE, ANDROID_PIECE * 2)) }],
		['saveAppend', { b64: reference(bytes.subarray(ANDROID_PIECE * 2)) }]
	]);
});

test('saveAppend waits for each piece to be taken before sending the next', async () => {
	let taken = 0;
	const takenBefore: number[] = [];
	window.HUBW = {
		call: async () => {
			takenBefore.push(taken);
			await Promise.resolve();
			taken++;
			return {};
		}
	};
	await saveAppend(new Uint8Array(DESKTOP_PIECE + 1));
	expect(takenBefore).toEqual([0, 1]);
});

test('saveFlush asks for the pieces to be written that many times', async () => {
	const calls = desktop();
	await saveFlush(7);
	expect(calls).toEqual([['saveFlush', { times: 7 }]]);
});

test('saveFlush fails with the host error code', async () => {
	desktop(() => ({ error: 'full' }));
	await expect(saveFlush(1)).rejects.toThrow('full');
});

test('saveEnd gives the path the file was written to', async () => {
	desktop(() => ({ path: '/music/a.wav' }));
	expect(await saveEnd()).toBe('/music/a.wav');
});

test('saveEnd gives an empty path when the host names none', async () => {
	desktop(() => 'done');
	expect(await saveEnd()).toBe('');
});

test('saveCancel asks the host to delete the half-written file', async () => {
	const calls = desktop();
	await saveCancel();
	expect(calls).toEqual([['saveCancel', {}]]);
});

test('saveCancel never fails, even when the host does', async () => {
	desktop(() => new Error('write'));
	await expect(saveCancel()).resolves.toBeUndefined();
});

test('saveCancel never fails in a plain browser', async () => {
	await expect(saveCancel()).resolves.toBeUndefined();
});

test('saveShow asks the host to show the file in its folder', async () => {
	const calls = desktop();
	await saveShow();
	expect(calls).toEqual([['saveShow', {}]]);
});

test('saveShow fails in a plain browser', async () => {
	await expect(saveShow()).rejects.toThrow(NO_HOST);
});
