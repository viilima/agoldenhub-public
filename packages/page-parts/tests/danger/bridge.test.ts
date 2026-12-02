import { describe, expect, test, vi } from 'vitest';
import { findDangerBridge } from '#lib/components/danger/bridge.js';

const host = (parts: Partial<Window>): Window => parts as Window;

test('a plain browser has no bridge', () => {
	expect(findDangerBridge(host({}))).toBeNull();
});

describe('Android (AGDanger)', () => {
	const android = (info: () => string, run: (action: string) => string) =>
		findDangerBridge(host({ AGDanger: { info, run } }));

	test('is preferred over trayOpt', async () => {
		const tray = vi.fn();
		const bridge = findDangerBridge(
			host({
				AGDanger: { info: () => '{"android":true}', run: () => '{}' },
				trayOpt: tray
			})
		);
		expect(await bridge?.info()).toEqual({ android: true });
		expect(tray).not.toHaveBeenCalled();
	});

	test('info: parses the JSON and keeps only booleans', async () => {
		const bridge = android(
			() =>
				JSON.stringify({
					android: 'yes',
					can: { reset: true, uninstall: false, uninstallAll: 1, other: true }
				}),
			() => '{}'
		);
		expect(await bridge?.info()).toEqual({ can: { reset: true, uninstall: false } });
	});

	test('info: not JSON, not an object, or a throw gives null', async () => {
		expect(
			await android(
				() => 'oops',
				() => ''
			)?.info()
		).toBeNull();
		expect(
			await android(
				() => '[1]',
				() => ''
			)?.info()
		).toBeNull();
		expect(
			await android(
				() => {
					throw new Error('gone');
				},
				() => ''
			)?.info()
		).toBeNull();
	});

	test('run: passes the action and reads the result', async () => {
		const run = vi.fn(() => JSON.stringify({ ok: false, cancelled: true, note: 'No', extra: 1 }));
		const result = await android(() => '{}', run)?.run('uninstallAll');
		expect(run).toHaveBeenCalledWith('uninstallAll');
		expect(result).toEqual({ ok: false, cancelled: true, note: 'No' });
	});

	test('run: calls the method on the bridge object itself', async () => {
		const AGDanger = {
			answer: '{"ok":true}',
			info(): string {
				return '{}';
			},
			run(this: { answer: string }): string {
				return this.answer;
			}
		};
		expect(await findDangerBridge(host({ AGDanger }))?.run('reset')).toEqual({ ok: true });
	});

	test('run: an answer that is no object says nothing; a throw is a failure with its reason', async () => {
		expect(
			await android(
				() => '{}',
				() => '"done"'
			)?.run('reset')
		).toEqual({});
		const failed = await android(
			() => '{}',
			() => {
				throw new Error('denied');
			}
		)?.run('reset');
		expect(failed).toEqual({ ok: false, note: 'Error: denied' });
	});
});

describe('Windows / Linux (trayOpt)', () => {
	test('info and run go through the danger channel', async () => {
		const trayOpt = vi.fn((value?: Record<string, unknown>) =>
			Promise.resolve(value?.v === 'info' ? { can: { uninstall: true } } : { ok: true, note: 5 })
		);
		const bridge = findDangerBridge(host({ trayOpt }));
		expect(await bridge?.info()).toEqual({ can: { uninstall: true } });
		expect(trayOpt).toHaveBeenLastCalledWith({ __x: 'danger', v: 'info' });
		expect(await bridge?.run('reset')).toEqual({ ok: true });
		expect(trayOpt).toHaveBeenLastCalledWith({ __x: 'danger', v: 'reset' });
	});

	test('odd answers: null info, empty result', async () => {
		const bridge = findDangerBridge(host({ trayOpt: () => Promise.resolve('nope') }));
		expect(await bridge?.info()).toBeNull();
		expect(await bridge?.run('reset')).toEqual({});
	});

	test('a failing channel rejects (the caller shows it)', async () => {
		const bridge = findDangerBridge(host({ trayOpt: () => Promise.reject(new Error('closed')) }));
		await expect(bridge?.run('reset')).rejects.toThrow('closed');
	});
});
