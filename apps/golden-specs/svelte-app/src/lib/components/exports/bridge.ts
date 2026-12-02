// The saved files' host calls (docs/host-bridge.md): `saveFile`, `openFile`, `shareFile`, `openFolder`. In a plain
// browser there is no host: saving downloads the file instead, and nothing else is offered.
import { asString } from '@agoldenhub/types';
import { call, callRecord, hasHost } from '#lib/bridge.js';

/** where the host put a file */
export interface SavedFile {
	/** its path on disk ('' in a plain browser, maybe on Android) */
	readonly path: string;
	/** its name as saved (a taken name gets " (2)") */
	readonly name: string;
	/** Android: its content:// address, what open and share take ('' elsewhere) */
	readonly uri: string;
}

/** the browser's own download of the file, through a link made for it */
function download(name: string, mime: string, b64: string): void {
	const a = document.createElement('a');
	a.href = `data:${mime};base64,${b64}`;
	a.download = name;
	document.body.append(a);
	a.click();
	a.remove();
}

/** saves the bytes (base64) under the suggested name: in the save folder, or the browser's downloads */
export async function saveFile(name: string, mime: string, b64: string): Promise<SavedFile> {
	if (!hasHost()) {
		download(name, mime, b64);
		return { path: '', name, uri: '' };
	}
	const a = await callRecord('saveFile', { name, mime, b64 });
	return { path: asString(a.path), name: asString(a.name) || name, uri: asString(a.uri) };
}

/** opens a saved file in the system's own app (Android by its address, desktop by its path) */
export async function openFile(file: SavedFile, mime: string): Promise<void> {
	await call('openFile', file.uri ? { uri: file.uri, mime } : { path: file.path });
}

/** Android's share sheet for a saved file */
export async function shareFile(file: SavedFile, mime: string): Promise<void> {
	await call('shareFile', { uri: file.uri, mime });
}

/** opens the save folder (desktop) */
export async function openFolder(): Promise<void> {
	await call('openFolder');
}
