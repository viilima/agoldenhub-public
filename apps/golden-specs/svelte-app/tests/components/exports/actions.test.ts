// What the saving buttons do, with the host faked on window.HUBW. The pictures themselves are drawn in draw.ts
// (jsdom has no canvas): here they are stand-in bytes.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
	afterScan,
	levelChanged,
	openPicture,
	openSaveFolder,
	openText,
	saveReport,
	saveSummary,
	sharePicture
} from '#lib/components/exports/actions.js';
import { exportsState } from '#lib/components/exports/exports.svelte.js';
import { fingerprint, report } from '#lib/components/report/index.js';
import { hostInfo } from '#lib/state/index.js';
import { pc } from '../../support/reports.js';

vi.mock('#lib/components/exports/draw.js', () => ({
	pictureJpeg: () => 'UElD',
	summaryJpeg: () => 'U1VN'
}));

const FOLDER = '/home/me/aGolden/aGoldenSpecs/Files';

/** a desktop host saving into FOLDER (Android: with a content:// address too) */
function host(android = false) {
	const call = vi.fn((name: string, args: Record<string, unknown>): Promise<unknown> => {
		if (name !== 'saveFile') return Promise.resolve({});
		const n = String(args.name);
		return Promise.resolve({
			path: `${FOLDER}/${n}`,
			name: n,
			...(android ? { uri: `content://files/${n}` } : {})
		});
	});
	window.HUBW = { call };
	return call;
}

beforeEach(() => {
	localStorage.clear();
	report.report = pc;
	report.at = new Date(2026, 0, 2);
	report.level = 1;
	exportsState.busy = null;
	exportsState.autoSave = false;
	exportsState.clear();
	hostInfo.version = '1.2.0';
	hostInfo.canShare = false;
	hostInfo.canShow = false;
});
afterEach(() => {
	delete window.HUBW;
	vi.restoreAllMocks();
});

test('saving: the picture and the text, named after the device, the day and the level', async () => {
	const call = host();
	await saveReport();
	expect(call.mock.calls.map((c) => [c[0], c[1].name, c[1].mime])).toEqual([
		['saveFile', 'DESK-2026-01-02-general.jpg', 'image/jpeg'],
		['saveFile', 'DESK-2026-01-02-general.txt', 'text/plain']
	]);
	expect(call.mock.calls[0]?.[1].b64).toBe('UElD');
	const txt = atob(String(call.mock.calls[1]?.[1].b64));
	expect(txt.startsWith('\xEF\xBB\xBFaGoldenSpecs')).toBe(true);
	expect(txt).toContain('Made with aGoldenSpecs 1.2.0');
});

test('a save says what it saved and in which folder, and keeps the files for Open', async () => {
	host();
	await saveReport();
	expect(exportsState.note).toEqual({
		kind: 'saved',
		what: 'report',
		names: ['DESK-2026-01-02-general.jpg', 'DESK-2026-01-02-general.txt'],
		where: FOLDER,
		downloaded: false
	});
	expect(exportsState.picture?.path).toBe(`${FOLDER}/DESK-2026-01-02-general.jpg`);
	expect(exportsState.busy).toBeNull();
});

test('a save remembers the hardware it saved', async () => {
	host();
	await saveReport();
	expect(JSON.parse(localStorage.getItem('agoldenspecs:savedPrint') ?? 'null')).toBe(
		fingerprint(pc)
	);
});

test("a failed save says why (the host's code) and remembers nothing", async () => {
	window.HUBW = { call: () => Promise.resolve({ error: 'write' }) };
	await saveReport();
	expect(exportsState.note).toEqual({ kind: 'failed', why: 'write' });
	expect(exportsState.picture).toBeNull();
	expect(localStorage.getItem('agoldenspecs:savedPrint')).toBeNull();
});

test('nothing to save before a report, nor twice at once', async () => {
	const call = host();
	exportsState.busy = 'summary';
	await saveReport();
	exportsState.busy = null;
	report.report = null;
	await saveSummary();
	expect(call).not.toHaveBeenCalled();
});

test('in a plain browser the files are downloads', async () => {
	const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
	await saveReport();
	expect(click).toHaveBeenCalledTimes(2);
	expect(exportsState.note).toMatchObject({ kind: 'saved', where: '', downloaded: true });
});

test('the quick summary: one picture; on Android the share sheet opens right after', async () => {
	const call = host(true);
	hostInfo.canShare = true;
	await saveSummary();
	expect(call.mock.calls.map((c) => [c[0], c[1].name ?? c[1].uri])).toEqual([
		['saveFile', 'DESK-2026-01-02-summary.jpg'],
		['shareFile', 'content://files/DESK-2026-01-02-summary.jpg']
	]);
	expect(exportsState.note).toMatchObject({ kind: 'saved', what: 'summary' });
});

test('on the desktop the summary is only saved', async () => {
	const call = host();
	hostInfo.canShow = true;
	await saveSummary();
	expect(call).toHaveBeenCalledTimes(1);
});

test('Open: by path on the desktop, by address and type on Android; Open folder', async () => {
	const call = host();
	await saveReport();
	await openPicture();
	await openText();
	await openSaveFolder();
	expect(call.mock.calls.slice(2)).toEqual([
		['openFile', { path: `${FOLDER}/DESK-2026-01-02-general.jpg` }],
		['openFile', { path: `${FOLDER}/DESK-2026-01-02-general.txt` }],
		['openFolder', {}]
	]);
	const android = host(true);
	await saveReport();
	await openText();
	await sharePicture();
	expect(android.mock.calls.slice(2)).toEqual([
		['openFile', { uri: 'content://files/DESK-2026-01-02-general.txt', mime: 'text/plain' }],
		['shareFile', { uri: 'content://files/DESK-2026-01-02-general.jpg', mime: 'image/jpeg' }]
	]);
});

test("an Open that fails says why; another level forgets the last save's files", async () => {
	host();
	await saveReport();
	window.HUBW = { call: () => Promise.resolve({ error: 'not-allowed' }) };
	await openPicture();
	expect(exportsState.note).toEqual({ kind: 'notOpened', why: 'not-allowed' });
	levelChanged();
	expect([exportsState.note, exportsState.picture, exportsState.text]).toEqual([null, null, null]);
});

test('after a scan: saved by itself when the switch is on and the hardware changed', async () => {
	const call = host();
	localStorage.setItem('agoldenspecs:autoSave', 'true');
	localStorage.setItem('agoldenspecs:savedPrint', JSON.stringify('cpu:Something else'));
	expect(await afterScan(pc)).toBe(true);
	expect(call).toHaveBeenCalledTimes(2);
	expect(exportsState.note).toMatchObject({ kind: 'saved', what: 'auto' });
});

test('after a scan: nothing when the hardware is the one saved last', async () => {
	const call = host();
	localStorage.setItem('agoldenspecs:autoSave', 'true');
	localStorage.setItem('agoldenspecs:savedPrint', JSON.stringify(fingerprint(pc)));
	expect(await afterScan(pc)).toBe(false);
	expect(call).not.toHaveBeenCalled();
});

test('after a scan: nothing while the switch is off (the default)', async () => {
	const call = host();
	expect(await afterScan(pc)).toBe(false);
	expect(call).not.toHaveBeenCalled();
});

test('after a scan: nothing in a plain browser, even with the switch on', async () => {
	const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
	localStorage.setItem('agoldenspecs:autoSave', 'true');
	expect(await afterScan(pc)).toBe(false);
	expect(click).not.toHaveBeenCalled();
});

test('after a summary, Open the text no longer opens the report saved before', async () => {
	host(false);
	await saveReport();
	expect(exportsState.text).not.toBeNull();
	await saveSummary();
	expect(exportsState.text).toBeNull();
});
