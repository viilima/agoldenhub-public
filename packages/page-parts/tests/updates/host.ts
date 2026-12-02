// A made-up host for the update tests: each call takes the next answer for its name (the last one repeats); an
// answer { error } fails with its code, as the page's call transport does. Remembers the names.
import { isRecord } from '@agoldenhub/types';
import { Updater } from '../../src/updates/updater.svelte.js';

export type Answer = () => unknown;

export interface FakeHost {
	names: string[];
	version: string;
	android: boolean;
	updater: Updater;
}

export function fakeHost(answers: Partial<Record<string, Answer[]>> = {}): FakeHost {
	const used: Record<string, number> = {};
	const host: FakeHost = {
		names: [],
		version: '1.4.0',
		android: false,
		updater: new Updater({
			appName: 'aGoldenNoise',
			call: (name) => {
				host.names.push(name);
				const list = answers[name] ?? [];
				const at = used[name] ?? 0;
				used[name] = at + 1;
				const answer = (list[at] ?? list.at(-1))?.() ?? {};
				if (answer instanceof Error) return Promise.reject(answer);
				if (isRecord(answer) && typeof answer.error === 'string')
					return Promise.reject(new Error(answer.error));
				return Promise.resolve(answer);
			},
			version: () => host.version,
			android: () => host.android
		})
	};
	return host;
}

export const UP_TO_DATE: Answer = () => ({ available: false, current: '1.4.0' });
export const NEWER: Answer = () => ({ available: true, latest: '1.5.0', current: '1.4.0' });
export const failing =
	(code: string): Answer =>
	() => ({ error: code });
