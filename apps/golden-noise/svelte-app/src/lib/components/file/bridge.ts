// The host calls that write the file (docs/host-bridge.md): begin, the block in pieces, flush it N times, end. The
// desktop app takes bytes; the Android app takes base64 text.
import { asString, isRecord } from '@agoldenhub/types';
import { call, callRecord } from '#lib/bridge.js';

/** bytes per piece: 4 MB to the desktop app, 768 kB (1 MB of text) to Android */
const DESKTOP_PIECE = 4 << 20;
const ANDROID_PIECE = 3 << 18;

/** bytes as base64, in slices so no call gets too many arguments */
export function base64(bytes: Uint8Array): string {
	let text = '';
	for (let i = 0; i < bytes.length; i += 0x8000)
		text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(text);
}

export type Begun =
	{ readonly cancelled: true } | { readonly cancelled: false; readonly path: string };

/** asks where to save (the host's own picker); `path` is where it will be */
export async function saveBegin(name: string, mime: string): Promise<Begun> {
	const answer = await callRecord('saveBegin', { name, mime });
	if (answer.cancelled === true) return { cancelled: true };
	return { cancelled: false, path: asString(answer.path, name) };
}

export async function saveAppend(bytes: Uint8Array): Promise<void> {
	const android = !window.HUBW;
	const piece = android ? ANDROID_PIECE : DESKTOP_PIECE;
	for (let i = 0; i < bytes.length; i += piece) {
		const part = bytes.subarray(i, i + piece);
		await call('saveAppend', android ? { b64: base64(part) } : { bytes: part });
	}
}

/** writes what was appended since the last flush `times` times; progress comes through window.saveProgress */
export async function saveFlush(times: number): Promise<void> {
	await call('saveFlush', { times });
}

export async function saveEnd(): Promise<string> {
	const answer = await call('saveEnd');
	return isRecord(answer) ? asString(answer.path) : '';
}

export async function saveCancel(): Promise<void> {
	await call('saveCancel').catch(() => undefined);
}

export async function saveShow(): Promise<void> {
	await call('saveShow');
}
