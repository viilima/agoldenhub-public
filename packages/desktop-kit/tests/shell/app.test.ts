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
