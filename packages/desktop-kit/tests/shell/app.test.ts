import { describe, expect, test, vi } from 'vitest';

type Listener = (...args: unknown[]) => void;
const M = vi.hoisted(() => ({ on: new Map<string, Listener>() }));
vi.mock('electron', () => ({
	app: {
		on: (name: string, fn: Listener) => M.on.set(name, fn)
	}
}));

const { noSpellcheck, textSizeKeys } = await import('../../src/shell/app.js');

describe('noSpellcheck', () => {
	test('every new session has spell-check off and no languages', () => {
		noSpellcheck();
		const session = { setSpellCheckerEnabled: vi.fn(), setSpellCheckerLanguages: vi.fn() };
		M.on.get('session-created')?.(session);
		expect(session.setSpellCheckerEnabled).toHaveBeenCalledWith(false);
		expect(session.setSpellCheckerLanguages).toHaveBeenCalledWith([]);
	});
});

describe('textSizeKeys', () => {
	const press = (input: Record<string, unknown>) => {
		textSizeKeys();
		const on = new Map<string, Listener>();
		const executeJavaScript = vi.fn(() => Promise.resolve());
		M.on.get('web-contents-created')?.(null, {
			on: (n: string, fn: Listener) => on.set(n, fn),
			executeJavaScript
		});
		const preventDefault = vi.fn();
		on.get('before-input-event')?.({ preventDefault }, { type: 'keyDown', alt: false, ...input });
		return { preventDefault, executeJavaScript };
	};
	test('Ctrl + goes to the page, not to Electron', () => {
		const r = press({ control: true, key: '+' });
		expect(r.preventDefault).toHaveBeenCalled();
		expect(r.executeJavaScript).toHaveBeenCalledWith('window.agTextSize && agTextSize.key("+")');
	});
	test('other keys, or with Alt, are left alone', () => {
		expect(press({ control: true, key: 'a' }).preventDefault).not.toHaveBeenCalled();
		expect(press({ control: true, alt: true, key: '0' }).preventDefault).not.toHaveBeenCalled();
		expect(press({ key: '0' }).preventDefault).not.toHaveBeenCalled();
	});
});

// the hub's start-up turns these on (packages/desktop/tests/shell/start.test.ts)
describe('textSizeKeys, every window', () => {
	const page = () => {
		const wcOn = new Map<string, Listener>();
		const wc = {
			on: (n: string, fn: Listener) => wcOn.set(n, fn),
			executeJavaScript: vi.fn<(js: string) => Promise<unknown>>(() => Promise.resolve())
		};
		M.on.get('web-contents-created')?.({}, wc);
		const press = (input: Record<string, unknown>): boolean => {
			const e = { preventDefault: vi.fn() };
			wcOn.get('before-input-event')?.(e, { type: 'keyDown', ...input });
			return e.preventDefault.mock.calls.length > 0;
		};
		return { wc, press };
	};
	test('Ctrl + / − / 0 go to the page instead of Electron’s zoom', () => {
		textSizeKeys();
		const { wc, press } = page();
		expect(press({ key: '+', control: true })).toBe(true);
		expect(press({ key: '0', meta: true })).toBe(true);
		expect(wc.executeJavaScript).toHaveBeenCalledWith('window.agTextSize && agTextSize.key("+")');
	});
	test('other keys, Alt combinations and plain keys are left alone', () => {
		textSizeKeys();
		const { wc, press } = page();
		expect(press({ key: '+', control: true, alt: true })).toBe(false);
		expect(press({ key: '+' })).toBe(false);
		expect(press({ key: 'a', control: true })).toBe(false);
		expect(wc.executeJavaScript).not.toHaveBeenCalled();
	});
});
