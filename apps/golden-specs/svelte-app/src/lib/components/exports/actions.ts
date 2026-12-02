// What the saving buttons do: make the files, hand them to the host (or the browser's downloads), say where they went;
// open or share them afterwards; save a report by itself after a scan when the hardware changed.
import { errorMessage } from '@agoldenhub/types';
import { hasHost } from '#lib/bridge.js';
import { fingerprint, report } from '#lib/components/report/index.js';
import type { Report } from '#lib/contract/index.js';
import { hostInfo, store, stored } from '#lib/state/index.js';
import { openFile, openFolder, type SavedFile, saveFile, shareFile } from './bridge.js';
import { pictureJpeg, summaryJpeg } from './draw.js';
import { exportsState } from './exports.svelte.js';
import {
	base64Text,
	fileBase,
	folderOf,
	reportText,
	shouldAutoSave,
	summaryName
} from './model.js';
import {
	AUTO_SAVE_KEY,
	BOM,
	DATE_OPTIONS,
	JPEG_MIME,
	SAVED_PRINT_KEY,
	TEXT_MIME
} from './presets.js';
import { parseAutoSave, parseSavedPrint } from './saved.js';

const savedNote = (what: 'report' | 'auto' | 'summary', files: readonly SavedFile[]) =>
	({
		kind: 'saved',
		what,
		names: files.map((f) => f.name),
		where: folderOf(files[0]?.path ?? ''),
		downloaded: !hasHost()
	}) as const;

/** what the pictures say besides the report */
const words = (at: Date) => ({
	date: at.toLocaleDateString(undefined, DATE_OPTIONS),
	version: hostInfo.version
});

/** Saves the report at the level shown: its picture and its text. `auto`: saved by itself after a scan. */
export async function saveReport(auto = false): Promise<void> {
	const r = report.report;
	if (!r || exportsState.busy) return;
	const s = exportsState;
	s.busy = 'report';
	s.note = { kind: 'saving' };
	try {
		const at = report.at ?? new Date();
		const level = report.level;
		const base = fileBase(r, at, level);
		const jpg = await saveFile(`${base}.jpg`, JPEG_MIME, pictureJpeg(r, level, words(at)));
		const text = reportText(r, level, { scanned: at.toLocaleString(), version: hostInfo.version });
		const txt = await saveFile(`${base}.txt`, TEXT_MIME, base64Text(BOM + text));
		s.picture = jpg;
		s.text = txt;
		store(SAVED_PRINT_KEY, fingerprint(r));
		s.note = savedNote(auto ? 'auto' : 'report', [jpg, txt]);
	} catch (error) {
		s.note = { kind: 'failed', why: errorMessage(error) };
	} finally {
		s.busy = null;
	}
}

/** Saves the quick summary picture; on Android the share sheet opens right after (the point is to send it). */
export async function saveSummary(): Promise<void> {
	const r = report.report;
	if (!r || exportsState.busy) return;
	const s = exportsState;
	s.busy = 'summary';
	s.note = { kind: 'saving' };
	try {
		const at = report.at ?? new Date();
		const name = summaryName(r, at);
		const jpg = await saveFile(name, JPEG_MIME, summaryJpeg(r, words(at)));
		s.picture = jpg;
		// "Open the text" belonged to the report saved before: it goes with this note
		s.text = null;
		s.note = savedNote('summary', [jpg]);
		if (hostInfo.canShare && jpg.uri) await shareFile(jpg, JPEG_MIME);
	} catch (error) {
		s.note = { kind: 'failed', why: errorMessage(error) };
	} finally {
		s.busy = null;
	}
}

/** runs an Open / Share; a failure replaces the message */
async function attempt(job: () => Promise<void>): Promise<void> {
	try {
		await job();
	} catch (error) {
		exportsState.note = { kind: 'notOpened', why: errorMessage(error) };
	}
}

export const openPicture = (): Promise<void> =>
	attempt(async () => {
		if (exportsState.picture) await openFile(exportsState.picture, JPEG_MIME);
	});

export const openText = (): Promise<void> =>
	attempt(async () => {
		if (exportsState.text) await openFile(exportsState.text, TEXT_MIME);
	});

export const sharePicture = (): Promise<void> =>
	attempt(async () => {
		if (exportsState.picture) await shareFile(exportsState.picture, JPEG_MIME);
	});

export const openSaveFolder = (): Promise<void> => attempt(openFolder);

/** another level was chosen: the last save's message and buttons go */
export function levelChanged(): void {
	exportsState.clear();
}

/**
 * After a scan that worked: saves a report by itself when the switch is on, in the app, and the hardware differs
 * from the last saved report's. True when it saved (or tried to).
 */
export async function afterScan(r: Report): Promise<boolean> {
	const go = shouldAutoSave(r, {
		on: parseAutoSave(stored(AUTO_SAVE_KEY)),
		host: hasHost(),
		savedPrint: parseSavedPrint(stored(SAVED_PRINT_KEY))
	});
	if (go) await saveReport(true);
	return go;
}
