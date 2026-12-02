import { beforeAll, describe, expect, test, vi } from 'vitest';
import { installHostApi } from '#lib/host.js';
import { hub, tabs, textSize } from '#lib/state/index.js';

// a saved text size, there before the modules load
vi.hoisted(() => {
	localStorage.setItem('agolden-textsize', '1.25');
});

beforeAll(() => {
	vi.stubGlobal('scrollTo', vi.fn());
	installHostApi();
});

const back = (): boolean | undefined => window.agBack?.();

describe('installHostApi', () => {
	test('puts what the hosts call on window', () => {
		for (const name of [
			'hubDone',
			'hubProgress',
			'hubRefresh',
			'updateAll',
			'install',
			'agBack'
		] as const)
			expect(window[name], name).toBeTypeOf('function');
		expect(window.agTextSize).toBeDefined();
	});

	test('applies the saved text size before the first render', () => {
		expect(document.documentElement.style.getPropertyValue('--text-zoom')).toBe('1.25');
	});

	test('agTextSize drives the text size', () => {
		textSize.reset();
		window.agTextSize?.bigger();
		expect(textSize.zoom).toBe(1.1);
		window.agTextSize?.smaller();
		window.agTextSize?.smaller();
		expect(textSize.zoom).toBe(0.9);
		window.agTextSize?.reset();
		expect(textSize.zoom).toBe(1);
		expect(window.agTextSize?.key('+')).toBe(true);
		expect(window.agTextSize?.key('q')).toBe(false);
		textSize.reset();
	});

	test('hubProgress records how far an install is', () => {
		window.hubProgress?.('gif', 40, 'Downloading');
		expect(hub.progress.gif).toEqual({ pct: 40, text: 'Downloading' });
	});

	test('hubRefresh asks for the status again (in a plain browser: the error shows)', async () => {
		hub.error = null;
		window.hubRefresh?.();
		await vi.waitFor(() => {
			expect(hub.error).toBe('Open this inside the aGoldenHub app.');
		});
	});
});

describe('Back', () => {
	test('from Settings: back to Apps; on Apps: nothing left (the phone leaves the app)', () => {
		tabs.show('set');
		expect(back()).toBe(true);
		expect(tabs.current).toBe('apps');
		expect(back()).toBe(false);
	});
});
