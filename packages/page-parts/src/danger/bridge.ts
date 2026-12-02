import { isRecord } from '@agoldenhub/types';

export type DangerAction = 'reset' | 'uninstall' | 'uninstallAll';

declare global {
	interface Window {
		/** Windows / Linux app (its preload): the tray / window options and the Danger zone, one channel */
		trayOpt?: (value?: Record<string, unknown>) => Promise<unknown>;
		/** Android app (Danger.java): both answer right away, in JSON */
		AGDanger?: { info(): string; run(action: DangerAction): string };
	}
}
export interface DangerInfo {
	android?: boolean;
	can?: Partial<Record<DangerAction, boolean>>;
}
interface DangerResult {
	ok?: boolean;
	cancelled?: boolean;
	note?: string;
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
export function findDangerBridge(host: Window): DangerBridge | null {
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
