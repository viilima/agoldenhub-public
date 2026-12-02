import { afterEach, describe, expect, test, vi } from 'vitest';
import { type AndroidHost, type DesktopHost, hostBridge } from '../src/bridge.js';

/** where the hosts put their bridges; the tests put fakes here */
const hosts: { desktop?: DesktopHost | undefined; android?: AndroidHost | undefined } = {};
const { call, callRecord, onCallDone } = hostBridge({
	desktop: () => hosts.desktop,
	android: () => hosts.android,
	noHost: 'Open this inside the app.'
});

afterEach(() => {
	delete hosts.desktop;
	delete hosts.android;
});

test('a plain browser: every call fails, with the app’s sentence', async () => {
	await expect(call('status')).rejects.toThrow('Open this inside the app.');
});

describe('Windows / Linux (the desktop host)', () => {
	test('passes name and args ({} when none) and gives back the answer', async () => {
		const hostCall = vi.fn(() => Promise.resolve({ apps: [] }));
		hosts.desktop = { call: hostCall };
		expect(await call('status', { fresh: true })).toEqual({ apps: [] });
		expect(hostCall).toHaveBeenLastCalledWith('status', { fresh: true });
		await call('running');
		expect(hostCall).toHaveBeenLastCalledWith('running', {});
	});

	test('an answer with an error rejects with it', async () => {
		hosts.desktop = { call: () => Promise.resolve({ error: 'disk full' }) };
		await expect(call('install')).rejects.toThrow('disk full');
		hosts.desktop = { call: () => Promise.resolve({ error: new Error('boom') }) };
		await expect(call('install')).rejects.toThrow('boom');
	});

	test('a falsy error is no error', async () => {
		hosts.desktop = { call: () => Promise.resolve({ error: '', ok: true }) };
		expect(await call('x')).toEqual({ error: '', ok: true });
	});

	test('no answer becomes {}; other answers pass as they are', async () => {
		hosts.desktop = { call: () => Promise.resolve(undefined) };
		expect(await call('x')).toEqual({});
		hosts.desktop = { call: () => Promise.resolve('text') };
		expect(await call('x')).toBe('text');
	});

	test('callRecord: anything not an object counts as {}', async () => {
		hosts.desktop = { call: () => Promise.resolve(['a']) };
		expect(await callRecord('x')).toEqual({});
		hosts.desktop = { call: () => Promise.resolve({ keys: ['a'] }) };
		expect(await callRecord('x')).toEqual({ keys: ['a'] });
	});

	test('the desktop host wins when both are there', async () => {
		const android = vi.fn();
		hosts.android = { call: android };
		hosts.desktop = { call: () => Promise.resolve({ from: 'desktop' }) };
		expect(await call('x')).toEqual({ from: 'desktop' });
		expect(android).not.toHaveBeenCalled();
	});
});

describe('Android (the Android host + onCallDone)', () => {
	const androidCalls: [string, string, number][] = [];
	const lastId = (): number => androidCalls.at(-1)?.[2] ?? -1;
	const useAndroid = (): void => {
		hosts.android = {
			call: (name, args, id) => {
				androidCalls.push([name, args, id]);
			}
		};
	};

	test('sends the args as JSON with a new id; the answer comes through onCallDone', async () => {
		useAndroid();
		const pending = call('status', { fresh: false });
		const [name, args, id] = androidCalls.at(-1) ?? [];
		expect(name).toBe('status');
		expect(args).toBe('{"fresh":false}');
		onCallDone(id ?? -1, true, '{"apps":[1]}');
		expect(await pending).toEqual({ apps: [1] });
	});

	test('every call gets its own id, and answers can come in any order', async () => {
		useAndroid();
		const first = call('a');
		const firstId = lastId();
		const second = call('b');
		const secondId = lastId();
		expect(secondId).not.toBe(firstId);
		onCallDone(secondId, true, '"two"');
		onCallDone(firstId, true, '"one"');
		expect(await first).toBe('one');
		expect(await second).toBe('two');
	});

	test('a failure rejects with the answer’s error, or a general message', async () => {
		useAndroid();
		const withReason = call('install');
		onCallDone(lastId(), false, '{"error":"No space"}');
		await expect(withReason).rejects.toThrow('No space');
		const withoutReason = call('install');
		onCallDone(lastId(), false, 'not json');
		await expect(withoutReason).rejects.toThrow('Something went wrong.');
	});

	test('an empty or broken answer text is {}', async () => {
		useAndroid();
		const empty = call('x');
		onCallDone(lastId(), true, '');
		expect(await empty).toEqual({});
		const broken = call('x');
		onCallDone(lastId(), true, '{');
		expect(await broken).toEqual({});
	});

	test('an answer for an unknown or already answered id is ignored', async () => {
		useAndroid();
		const pending = call('x');
		const id = lastId();
		expect(() => {
			onCallDone(9999, true, '{}');
		}).not.toThrow();
		onCallDone(id, true, '"first"');
		onCallDone(id, false, '{"error":"second"}');
		expect(await pending).toBe('first');
	});
});
