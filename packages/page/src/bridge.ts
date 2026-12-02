// One way for a page to ask its host to do something, whichever host it runs in: the desktop app answers a call
// with a promise; the Android app answers later, by calling the page back with the call's id (`onCallDone`). The
// app passes in where its hosts put their bridges and what to say in a plain browser, which has none.
import { asString, errorMessage, isRecord, prop } from '@agoldenhub/types';

/** the Windows / Linux app's bridge: one call to the main process, answering with whatever the call returns */
export interface DesktopHost {
	call(name: string, args: Record<string, unknown>): Promise<unknown>;
}
/** the Android app's bridge: the answer comes later, through `onCallDone` with the same id */
export interface AndroidHost {
	call(name: string, args: string, id: number): void;
}

export interface HostBridgeOptions {
	/** the desktop app's bridge, read at every call (undefined: not in the desktop app) */
	desktop: () => DesktopHost | undefined;
	/** the Android app's bridge, read at every call */
	android: () => AndroidHost | undefined;
	/** why every call fails in a plain browser */
	noHost: string;
}

/** plain functions (closures over one bridge's pending calls): they can be passed around on their own */
export interface HostBridge {
	/** Asks the host to do something. What comes back is for the caller to look at: nothing is known about it here. */
	call: (name: string, args?: Record<string, unknown>) => Promise<unknown>;
	/** `call` for the answers that are an object (nearly all of them): anything else counts as an empty one */
	callRecord: (name: string, args?: Record<string, unknown>) => Promise<Record<string, unknown>>;
	/** the Android app's answer to call number `id` (the app puts this on `window` for its host to call) */
	onCallDone: (id: number, ok: boolean, text: string) => void;
}

interface Waiting {
	resolve: (answer: unknown) => void;
	reject: (error: Error) => void;
}

export function hostBridge(options: HostBridgeOptions): HostBridge {
	let nextCallId = 0;
	const waiting: Record<number, Waiting | undefined> = {};

	function onCallDone(id: number, ok: boolean, text: string): void {
		const pending = waiting[id];
		if (!pending) return;
		delete waiting[id];
		let answer: unknown = {};
		try {
			answer = JSON.parse(text || '{}');
		} catch {}
		if (ok) pending.resolve(answer);
		else pending.reject(new Error(asString(prop(answer, 'error')) || 'Something went wrong.'));
	}

	function call(name: string, args?: Record<string, unknown>): Promise<unknown> {
		const desktop = options.desktop();
		if (desktop)
			return desktop.call(name, args || {}).then((answer) => {
				if (isRecord(answer) && answer.error) throw new Error(errorMessage(answer.error));
				return answer || {};
			});
		const android = options.android();
		if (android)
			return new Promise((resolve, reject) => {
				const id = ++nextCallId;
				waiting[id] = { resolve, reject };
				android.call(name, JSON.stringify(args || {}), id);
			});
		return Promise.reject(new Error(options.noHost));
	}

	async function callRecord(
		name: string,
		args?: Record<string, unknown>
	): Promise<Record<string, unknown>> {
		const answer = await call(name, args);
		return isRecord(answer) ? answer : {};
	}

	return { call, callRecord, onCallDone };
}
