// Settings → Danger zone, the host's half: what the app's host says it can do (reset, uninstall) and asking it to do
// that. Every aGolden host speaks the same: Android's AGDanger (Danger.java) and the desktop's trayOpt
// (packages/desktop-kit/src/shell/danger.ts). The card is DangerZone in @agoldenhub/page-parts (which re-exports this).
import { isRecord } from '@agoldenhub/types';

export type DangerAction = 'reset' | 'uninstall' | 'uninstallAll';
export interface DangerInfo {
	android?: boolean;
	can?: Partial<Record<DangerAction, boolean>>;
}
export interface DangerResult {
	ok?: boolean;
	cancelled?: boolean;
	note?: string;
}
/** Android's bridge (Danger.java): both answer right away, in JSON */
export interface AndroidDanger {
	info(): string;
	run(action: DangerAction): string;
}
/** the desktop app's one channel for the tray / window options and the Danger zone (preload.cjs) */
export type TrayOpt = (value?: Record<string, unknown>) => Promise<unknown>;
/** where the hosts put their bridges: the page's `window` */
export interface DangerHosts {
	AGDanger?: AndroidDanger | undefined;
	trayOpt?: TrayOpt | undefined;
}
export interface DangerBridge {
	info: () => Promise<DangerInfo | null>;
	run: (action: DangerAction) => Promise<DangerResult>;
}

/** what the app said it can do; null when the answer isn't that */
function parseInfo(raw: unknown): DangerInfo | null {
	if (!isRecord(raw)) return null;
	const info: DangerInfo = {};
	if (typeof raw.android === 'boolean') info.android = raw.android;
	if (isRecord(raw.can)) {
		const can: Partial<Record<DangerAction, boolean>> = {};
		if (typeof raw.can.reset === 'boolean') can.reset = raw.can.reset;
		if (typeof raw.can.uninstall === 'boolean') can.uninstall = raw.can.uninstall;
		if (typeof raw.can.uninstallAll === 'boolean') can.uninstallAll = raw.can.uninstallAll;
		info.can = can;
	}
	return info;
}

/** what the app said happened (an answer that isn't one counts as "nothing to say") */
function parseResult(raw: unknown): DangerResult {
	if (!isRecord(raw)) return {};
	const result: DangerResult = {};
	if (typeof raw.ok === 'boolean') result.ok = raw.ok;
	if (typeof raw.cancelled === 'boolean') result.cancelled = raw.cancelled;
	if (typeof raw.note === 'string') result.note = raw.note;
	return result;
}

/**
 * Who does the work: the Android app (AGDanger, Danger.java) or the Windows / Linux app (trayOpt, packages/desktop-kit/src/shell/danger.ts).
 * Either one asks once more in its own pop-up before it does anything.
 *
 * @param host the window
 * @returns null where neither is there (a plain browser)
 */
export function findDangerBridge(host: DangerHosts): DangerBridge | null {
	const android = host.AGDanger;
	if (android?.run)
		// Android's bridge answers right away, in JSON; its methods must be called on the object itself
		return {
			info() {
				try {
					return Promise.resolve(parseInfo(JSON.parse(android.info())));
				} catch {
					return Promise.resolve(null);
				}
			},
			run(action) {
				try {
					return Promise.resolve(parseResult(JSON.parse(android.run(action))));
				} catch (error) {
					return Promise.resolve({ ok: false, note: String(error) });
				}
			}
		};
	const tray = host.trayOpt;
	if (typeof tray === 'function')
		return {
			info: async () => parseInfo(await tray({ __x: 'danger', v: 'info' })),
			run: async (action) => parseResult(await tray({ __x: 'danger', v: action }))
		};
	return null;
}
