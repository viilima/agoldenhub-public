// Test data shared by the ui tests
import { claudeKey } from '#lib/claude/key.svelte.js';
export { app, hubInfo } from './data.js';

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
	claudeKey.message = '';
}
