import { type DangerBridge, type DangerHosts, findDangerBridge } from '@agoldenhub/page';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import DangerZone from '../src/DangerZone.svelte';
import { dangerTexts } from '../src/danger-texts.js';

const texts = dangerTexts(false);

test('no host (a plain browser): nothing is drawn', () => {
	const { container } = render(DangerZone, { props: { bridge: null, texts } });
	expect(container.querySelector('.danger')).toBeNull();
});

test('folded until opened; then the buttons the host offers, each pressed 3 times', async () => {
	const bridge: DangerBridge = {
		info: () => Promise.resolve({ can: { reset: true } }),
		run: vi.fn<DangerBridge['run']>(() => Promise.resolve({ ok: true }))
	};
	render(DangerZone, { props: { bridge, texts } });
	const head = screen.getByRole('button', { name: /Danger zone/ });
	expect(head).toHaveAttribute('aria-expanded', 'false');
	await userEvent.click(head);
	expect(head).toHaveAttribute('aria-expanded', 'true');
	const reset = await screen.findByRole('button', { name: 'Reset the app' });
	await userEvent.click(reset);
	expect(reset).toHaveTextContent('Press 2 more times');
	await userEvent.click(reset);
	await userEvent.click(reset);
	expect(bridge.run).toHaveBeenCalledExactlyOnceWith('reset');
});

// the hosts' own bridges, found on window (findDangerBridge): the desktop app's trayOpt, Android's AGDanger
const hosts = window as Window & DangerHosts;
/** the desktop app's trayOpt: what the Danger zone can do, and what running an action answers */
function desktop(run: (action: unknown) => unknown = () => ({ ok: true })) {
	const trayOpt = vi.fn((value?: Record<string, unknown>): Promise<unknown> => {
		if (value?.v === 'info')
			return Promise.resolve({
				ok: true,
				can: { reset: true, uninstall: true, uninstallAll: false }
			});
		return Promise.resolve(run(value?.v));
	});
	hosts.trayOpt = trayOpt;
	return trayOpt;
}

const heading = () => screen.getByRole('button', { name: new RegExp(texts.heading) });

/** opens the card and waits for its buttons */
async function opened() {
	render(DangerZone, { props: { bridge: findDangerBridge(hosts), texts } });
	await userEvent.click(heading());
	return screen.findByRole('button', { name: texts.reset });
}

afterEach(() => {
	vi.useRealTimers();
	delete hosts.trayOpt;
	delete hosts.AGDanger;
});

test('a plain browser has no Danger zone', () => {
	render(DangerZone, { props: { bridge: findDangerBridge(hosts), texts } });
	expect(screen.queryByRole('button')).toBeNull();
});

describe('on the desktop', () => {
	test('folded at first, and nothing asked', () => {
		const trayOpt = desktop();
		render(DangerZone, { props: { bridge: findDangerBridge(hosts), texts } });
		expect(heading()).toHaveAttribute('aria-expanded', 'false');
		expect(trayOpt).not.toHaveBeenCalled();
	});

	test('opening it shows what this app can do, and folding hides it', async () => {
		desktop();
		await opened();
		expect(heading()).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByText(texts.why)).toBeVisible();
		expect(screen.getByRole('button', { name: texts.uninstall })).toBeVisible();
		expect(screen.queryByRole('button', { name: texts.uninstallAll })).toBeNull();
		await userEvent.click(heading());
		expect(heading()).toHaveAttribute('aria-expanded', 'false');
		expect(screen.getByText(texts.why)).not.toBeVisible();
	});

	test('a button counts the presses left, and only the third asks the app', async () => {
		const trayOpt = desktop();
		const reset = await opened();
		await userEvent.click(reset);
		expect(reset).toHaveTextContent(texts.pressMore(2));
		await userEvent.click(reset);
		expect(reset).toHaveTextContent(texts.pressMore(1));
		expect(trayOpt).not.toHaveBeenCalledWith({ __x: 'danger', v: 'reset' });
		await userEvent.click(reset);
		expect(trayOpt).toHaveBeenCalledWith({ __x: 'danger', v: 'reset' });
		expect(reset).toHaveTextContent(texts.reset);
	});

	test('the presses start over after 5 s without one', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
		desktop();
		render(DangerZone, { props: { bridge: findDangerBridge(hosts), texts } });
		await user.click(heading());
		const reset = await screen.findByRole('button', { name: texts.reset });
		await user.click(reset);
		vi.advanceTimersByTime(5000);
		await expect.poll(() => reset.textContent.trim()).toBe(texts.reset);
	});

	test('the button waits while the app asks in its own pop-up', async () => {
		let answer: (value: unknown) => void = () => {};
		desktop(() => new Promise((resolve) => (answer = resolve)));
		const reset = await opened();
		for (let press = 0; press < 3; press++) await userEvent.click(reset);
		expect(reset).toBeDisabled();
		answer({ ok: false, cancelled: true, note: 'not shown' });
		await expect.poll(() => reset).toBeEnabled();
		expect(screen.queryByText('not shown')).toBeNull();
	});

	test('what went wrong is said under the buttons', async () => {
		desktop(() => ({ ok: false, note: 'Close the app first.' }));
		const reset = await opened();
		for (let press = 0; press < 3; press++) await userEvent.click(reset);
		expect(await screen.findByText('Close the app first.')).toBeInTheDocument();
	});

	test('a call that fails is said too', async () => {
		desktop(() => Promise.reject(new Error('IPC closed')));
		const reset = await opened();
		for (let press = 0; press < 3; press++) await userEvent.click(reset);
		expect(await screen.findByText(`${texts.failed}IPC closed`)).toBeInTheDocument();
	});
});

test('Android: its own words for uninstall, through AGDanger', async () => {
	const run = vi.fn(() => '{"ok":true}');
	hosts.AGDanger = {
		info: () => '{"android":true,"can":{"uninstall":true}}',
		run
	};
	render(DangerZone, { props: { bridge: findDangerBridge(hosts), texts } });
	await userEvent.click(heading());
	const uninstall = await screen.findByRole('button', { name: texts.uninstallAndroid });
	expect(screen.getByText(texts.uninstallAndroidWhy)).toBeInTheDocument();
	for (let press = 0; press < 3; press++) await userEvent.click(uninstall);
	expect(run).toHaveBeenCalledWith('uninstall');
});
