import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

let stop = (): void => undefined;

/** a fresh page with what the hosts call put on window */
const install = async () => {
	const { installHostApi } = await import('#lib/host.js');
	stop = installHostApi();
	const state = await import('#lib/state/index.js');
	const { making } = await import('#lib/components/file/making.svelte.js');
	const { updater: updateLine } = await import('#lib/components/updates/index.js');
	const { textSize } = await import('@agoldenhub/page');
	const { call } = await import('#lib/bridge.js');
	return { ...state, making, updateLine, textSize, call };
};

const back = (): boolean | undefined => window.agBack?.();

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
	vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
	stop();
	stop = () => undefined;
	delete window.hubDone;
	delete window.saveProgress;
	delete window.updateProgress;
	delete window.agBack;
	delete window.agTextSize;
	delete window.HUBA;
	vi.unstubAllGlobals();
});

test('puts every function the hosts call on window', async () => {
	await install();
	for (const name of ['hubDone', 'saveProgress', 'updateProgress', 'agBack'] as const)
		expect(window[name], name).toBeTypeOf('function');
	expect(window.agTextSize).toBeDefined();
});

test('hubDone settles the Android call it answers', async () => {
	const { call } = await install();
	let id = -1;
	window.HUBA = {
		call: (_name, _args, callId) => {
			id = callId;
		}
	};
	const answer = call('info');
	window.hubDone?.(id, true, '{"version":"2.0.0"}');
	expect(await answer).toEqual({ version: '2.0.0' });
});

test('hubDone with a failure rejects the call with its code', async () => {
	const { call } = await install();
	let id = -1;
	window.HUBA = {
		call: (_name, _args, callId) => {
			id = callId;
		}
	};
	const answer = call('saveEnd');
	window.hubDone?.(id, false, '{"error":"full"}');
	await expect(answer).rejects.toThrow('full');
});

test('saveProgress moves the “Writing the file” bar while the file is being made', async () => {
	const { making } = await install();
	making.busy = true;
	window.saveProgress?.(42.4);
	expect(making.phase).toEqual({ name: 'writing', pct: 42 });
});

test('saveProgress after the file is done changes nothing', async () => {
	const { making } = await install();
	window.saveProgress?.(42);
	expect(making.phase).toBeNull();
});

test('updateProgress shows how far the download is', async () => {
	const { updateLine } = await install();
	window.updateProgress?.(37.6);
	expect(updateLine.message).toBe('Downloading… 38%');
});

test('applies the saved text size before the first render', async () => {
	localStorage.setItem('agolden-textsize', '1.25');
	await install();
	expect(document.documentElement.style.getPropertyValue('--text-zoom')).toBe('1.25');
});

test('agTextSize drives the text size', async () => {
	const { textSize } = await install();
	window.agTextSize?.bigger();
	expect(textSize.zoom).toBe(1.1);
	window.agTextSize?.smaller();
	window.agTextSize?.smaller();
	expect(textSize.zoom).toBe(0.9);
	window.agTextSize?.reset();
	expect(textSize.zoom).toBe(1);
	expect(window.agTextSize?.key('+')).toBe(true);
	expect(window.agTextSize?.key('q')).toBe(false);
});

describe('Back', () => {
	test('from Settings: back to Make; on Make: nothing left (the phone leaves the app)', async () => {
		const { tabs } = await install();
		tabs.show('set');
		expect(back()).toBe(true);
		expect(tabs.current).toBe('make');
		expect(back()).toBe(false);
	});

	test('once stopped, Back no longer leaves Settings', async () => {
		const { tabs } = await install();
		stop();
		tabs.show('set');
		expect(back()).toBe(false);
		expect(tabs.current).toBe('set');
	});
});

test('once stopped, Ctrl + no longer changes the text size', async () => {
	const { textSize } = await install();
	stop();
	document.dispatchEvent(new KeyboardEvent('keydown', { key: '+', ctrlKey: true }));
	expect(textSize.zoom).toBe(1);
});
