// Test data shared by the ui tests
import { claudeKey } from '#lib/claude/key.js';
import { type AppEntry, emptyHubInfo, type HubInfo } from '#lib/contract/index.js';

/** an installed, up-to-date app here, with whatever is changed */
export const app = (over: Partial<AppEntry> = {}): AppEntry => ({
	key: 'x',
	name: 'X',
	icon: '',
	desc: '',
	repo: '',
	platforms: 'both',
	onlyOn: '',
	here: true,
	installed: true,
	path: '',
	version: '1.0',
	latest: '1.0',
	latestError: '',
	selfUpdates: false,
	updatable: false,
	installUrl: '',
	installHint: '',
	fixedPlace: false,
	service: false,
	use: 0,
	last: 0,
	running: false,
	admin: false,
	adminCan: [],
	...over
});

/** a `status` answer: nothing set, with whatever is changed */
export const hubInfo = (over: Partial<HubInfo> = {}): HubInfo => ({ ...emptyHubInfo(), ...over });

/** what one host call answers: a thrown error (or a rejected promise) makes the call fail */
export type HostHandler = (args: Record<string, unknown>) => unknown;

export interface FakeHost {
	/** every call, in order */
	calls: { name: string; args: Record<string, unknown> }[];
	/** the answer per call name; a name without one answers {} */
	handlers: Partial<Record<string, HostHandler>>;
	/** the args of each call with this name, in order */
	argsOf: (name: string) => Record<string, unknown>[];
	/** the names of the calls, in order */
	names: () => string[];
}

/** The desktop app's bridge (window.HUBW), answering from `handlers`: the one place the page's tests fake. */
export function fakeDesktopHost(handlers: FakeHost['handlers'] = {}): FakeHost {
	const host: FakeHost = {
		calls: [],
		handlers,
		argsOf: (name) => host.calls.filter((call) => call.name === name).map((call) => call.args),
		names: () => host.calls.map((call) => call.name)
	};
	window.HUBW = {
		call: (name, args) => {
			host.calls.push({ name, args });
			const handler = host.handlers[name];
			try {
				return Promise.resolve(handler ? handler(args) : {});
			} catch (error) {
				return Promise.reject(error instanceof Error ? error : new Error(String(error)));
			}
		}
	};
	return host;
}

/** a promise to settle from the test, for a host call that is still on its way */
export function deferred<T = unknown>(): {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (error: Error) => void;
} {
	let resolve: (value: T) => void = () => {};
	let reject: (error: Error) => void = () => {};
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

/** No Claude key, without asking a host (claudeKey.save would call `claudeKey` under the desktop app). */
export function forgetClaudeKey(): void {
	claudeKey.value = '';
	claudeKey.has = false;
	claudeKey.status = '';
}
