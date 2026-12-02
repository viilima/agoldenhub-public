import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { DangerBridge, DangerInfo } from '#lib/components/danger/bridge.js';
import { DangerCard } from '#lib/components/danger/danger.svelte.js';
import { dangerTexts } from '#lib/components/danger/texts.js';

const texts = dangerTexts(false);
const ALL: DangerInfo = { can: { reset: true, uninstall: true, uninstallAll: true } };

function fakeBridge(info: DangerInfo | null = ALL) {
	const bridge = {
		info: vi.fn<DangerBridge['info']>(() => Promise.resolve(info)),
		run: vi.fn<DangerBridge['run']>(() => Promise.resolve({ ok: true }))
	};
	return bridge;
}

/** opens the card and waits for the buttons */
async function opened(bridge = fakeBridge()) {
	const card = new DangerCard(bridge, texts);
	card.toggle();
	await vi.waitFor(() => {
		expect(card.opening?.buttons.length).toBeGreaterThan(0);
	});
	return { card, bridge, buttons: card.opening?.buttons ?? [] };
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
	vi.useRealTimers();
});

describe('DangerCard', () => {
	test('starts closed, with nothing asked', () => {
		const bridge = fakeBridge();
		const card = new DangerCard(bridge, texts);
		expect(card.isOpen).toBe(false);
		expect(card.opening).toBeNull();
		expect(bridge.info).not.toHaveBeenCalled();
	});

	test('opening asks what the app can do and offers those buttons, in order', async () => {
		const { buttons } = await opened();
		expect(buttons.map((button) => button.text)).toEqual([
			'Reset the app',
			'Uninstall',
			'Uninstall and delete its settings'
		]);
		expect(buttons[0]?.why).toBe(texts.resetWhy);
	});

	test('only the actions the app can do', async () => {
		const { buttons } = await opened(fakeBridge({ can: { uninstall: true } }));
		expect(buttons.map((button) => button.text)).toEqual(['Uninstall']);
	});

	test('Android gets its own uninstall words', async () => {
		const { buttons } = await opened(fakeBridge({ android: true, can: { uninstall: true } }));
		expect(buttons[0]?.text).toBe(texts.uninstallAndroid);
		expect(buttons[0]?.why).toBe(texts.uninstallAndroidWhy);
	});

	test('the answer is asked once and kept for later openings', async () => {
		const { card, bridge } = await opened();
		card.toggle();
		expect(card.isOpen).toBe(false);
		card.toggle();
		await vi.waitFor(() => {
			expect(card.opening?.buttons).toHaveLength(3);
		});
		expect(bridge.info).toHaveBeenCalledOnce();
	});

	test('a failed info call offers nothing and is asked again next time', async () => {
		const bridge = fakeBridge();
		bridge.info.mockRejectedValueOnce(new Error('no'));
		const card = new DangerCard(bridge, texts);
		card.toggle();
		await Promise.resolve();
		await Promise.resolve();
		expect(card.opening?.buttons).toEqual([]);
		card.toggle();
		card.toggle();
		await vi.waitFor(() => {
			expect(card.opening?.buttons).toHaveLength(3);
		});
		expect(bridge.info).toHaveBeenCalledTimes(2);
	});

	test('a null info answer offers nothing', async () => {
		const bridge = fakeBridge(null);
		const card = new DangerCard(bridge, texts);
		card.toggle();
		await vi.waitFor(() => {
			expect(bridge.info).toHaveBeenCalled();
		});
		await Promise.resolve();
		expect(card.opening?.buttons).toEqual([]);
	});

	// BUG (src/lib/components/danger/danger.svelte.ts:145): an info answer that couldn't be read (null: on Android any
	// throw from AGDanger.info()) is kept as "can do nothing" for good, while a rejected one is asked again at the next
	// opening (line 148). The Danger zone then stays empty until the app restarts.
	test.fails('an unreadable info answer is asked again at the next opening', async () => {
		const bridge = fakeBridge();
		bridge.info.mockResolvedValueOnce(null);
		const card = new DangerCard(bridge, texts);
		card.toggle();
		await vi.waitFor(() => {
			expect(bridge.info).toHaveBeenCalledOnce();
		});
		await Promise.resolve();
		card.toggle();
		card.toggle();
		await vi.waitFor(() => {
			expect(card.opening?.buttons).toHaveLength(3);
		});
	});

	test('each opening is new: a late answer to an earlier one changes nothing on screen', async () => {
		const { card, bridge, buttons } = await opened();
		let finish: (value: { ok: boolean; note: string }) => void = () => {};
		bridge.run.mockReturnValueOnce(
			new Promise((resolve) => {
				finish = resolve;
			})
		);
		const reset = buttons[0];
		reset?.press();
		reset?.press();
		reset?.press();
		const first = card.opening;
		card.toggle();
		card.toggle();
		finish({ ok: false, note: 'late' });
		await Promise.resolve();
		await Promise.resolve();
		expect(card.opening).not.toBe(first);
		expect(card.opening?.message).toBe('');
		expect(first?.message).toBe('late');
	});
});

describe('a Danger button', () => {
	test('needs 3 presses; the words count down', async () => {
		const { bridge, buttons } = await opened();
		const reset = buttons[0];
		expect(reset?.isArmed).toBe(false);
		reset?.press();
		expect(reset?.isArmed).toBe(true);
		expect(reset?.text).toBe('Press 2 more times');
		reset?.press();
		expect(reset?.text).toBe('Press 1 more time');
		expect(bridge.run).not.toHaveBeenCalled();
		reset?.press();
		expect(bridge.run).toHaveBeenCalledExactlyOnceWith('reset');
		expect(reset?.isRunning).toBe(true);
		expect(reset?.text).toBe('Reset the app');
	});

	test('presses more than 5 s apart start over', async () => {
		const { bridge, buttons } = await opened();
		const reset = buttons[0];
		reset?.press();
		reset?.press();
		vi.advanceTimersByTime(5000);
		expect(reset?.isArmed).toBe(false);
		reset?.press();
		reset?.press();
		expect(bridge.run).not.toHaveBeenCalled();
	});

	test('pressing while the app is still asking does nothing', async () => {
		const { bridge, buttons } = await opened();
		bridge.run.mockReturnValueOnce(new Promise(() => {}));
		const reset = buttons[0];
		for (let i = 0; i < 6; i++) reset?.press();
		expect(bridge.run).toHaveBeenCalledOnce();
		expect(reset?.isArmed).toBe(false);
	});

	test('a failure with a note shows it; a cancel or a success says nothing', async () => {
		const { card, bridge, buttons } = await opened();
		const pressThrice = async (index: number) => {
			for (let i = 0; i < 3; i++) buttons[index]?.press();
			await vi.waitFor(() => {
				expect(buttons[index]?.isRunning).toBe(false);
			});
		};
		bridge.run.mockResolvedValueOnce({ ok: false, cancelled: true, note: 'cancelled' });
		await pressThrice(0);
		expect(card.opening?.message).toBe('');
		bridge.run.mockResolvedValueOnce({ ok: false, note: 'Access denied' });
		await pressThrice(1);
		expect(card.opening?.message).toBe('Access denied');
		bridge.run.mockResolvedValueOnce({ ok: true, note: 'fine' });
		await pressThrice(2);
		expect(card.opening?.message).toBe('');
	});

	test('a thrown failure shows "That didn\'t work: …"', async () => {
		const { card, bridge, buttons } = await opened();
		bridge.run.mockRejectedValueOnce(new Error('pipe closed'));
		for (let i = 0; i < 3; i++) buttons[1]?.press();
		await vi.waitFor(() => {
			expect(card.opening?.message).toBe("That didn't work: pipe closed");
		});
		expect(buttons[1]?.isRunning).toBe(false);
	});

	test('closing the card stops the pending countdowns', async () => {
		const { card, buttons } = await opened();
		buttons[0]?.press();
		expect(vi.getTimerCount()).toBe(1);
		card.dispose();
		expect(buttons[0]?.isArmed).toBe(false);
		expect(vi.getTimerCount()).toBe(0);
	});
});
