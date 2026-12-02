// The Settings rows only a host offers: shown when `info`'s can lists them, and changed through the host.
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { host } from '#lib/components/native/index.js';
import { NO_HOST } from '#lib/components/native/model.js';
import { SettingsPage } from '#lib/components/settings/index.js';
import { alarmSounds, keepAwake } from '#lib/components/timesup/index.js';
import { memory } from './memory.js';

vi.mock('#lib/components/alarms/index.js', () => ({
	alarms: { nativeList: () => [], dismissDue: () => 0 }
}));

type DesktopCall = (name: string, args: Record<string, unknown>) => Promise<unknown>;

const FRONT = 'Pop up on top when the alarm rings';
const VIBRATE = 'Vibrate-only alarm notification';
const WATCHDOG = "Reopen the app if it's closed while a timer runs";
const BUBBLE = 'Floating bubble';
const AWAKE = 'Keep the screen awake while a timer runs';
const ANDROID_HINT =
	"When the app is closed or the phone is locked, Android rings at the phone's alarm volume.";

// components share the page's one Svelte, so the state modules are reset rather than loaded fresh
async function reset(): Promise<void> {
	localStorage.clear();
	delete window.HUBW;
	host.setInfo(NO_HOST);
	host.setFront(false);
	for (const name of ['keepAwake', 'watchdog', 'bubble', 'vibrateOnly'] as const)
		host.setSwitch(name, false);
	keepAwake.setEnabled(false);
	localStorage.clear();
	await alarmSounds.load(memory());
}
beforeEach(reset);
afterEach(reset);

const box = (name: string): HTMLInputElement => screen.getByRole('checkbox', { name });

/** a host answering every call with `{ on }` as asked (`bubble`: always off, as when not allowed) */
function fakeHost(): ReturnType<typeof vi.fn<DesktopCall>> {
	const call = vi.fn<DesktopCall>((name, args) =>
		Promise.resolve({ on: name === 'bubble' ? false : args['on'] === true })
	);
	window.HUBW = { call };
	return call;
}

test('a plain browser shows none of the host rows, nor the Android hint', () => {
	render(SettingsPage);
	for (const name of [FRONT, VIBRATE, WATCHDOG, BUBBLE])
		expect(screen.queryByRole('checkbox', { name })).not.toBeInTheDocument();
	expect(screen.queryByText(ANDROID_HINT)).not.toBeInTheDocument();
	expect(box(AWAKE)).toBeInTheDocument();
});

test('each row shows only when can lists it', () => {
	host.setInfo({ platform: 'android', version: '', can: ['watchdog', 'nativeAlarms'] });
	render(SettingsPage);
	expect(box(WATCHDOG)).toBeInTheDocument();
	expect(screen.getByText(ANDROID_HINT)).toBeInTheDocument();
	for (const name of [FRONT, VIBRATE, BUBBLE])
		expect(screen.queryByRole('checkbox', { name })).not.toBeInTheDocument();
});

test('desktop: Pop up on top shows the saved value and saves a change, without a call', async () => {
	const call = fakeHost();
	host.setInfo({ platform: 'win32', version: '', can: ['raise'] });
	host.setFront(true);
	render(SettingsPage);
	expect(box(FRONT)).toBeChecked();
	await userEvent.click(box(FRONT));
	expect(host.front).toBe(false);
	expect(localStorage.getItem('ff.d.front')).toBe('false');
	expect(call).not.toHaveBeenCalled();
});

test.each([
	{ name: VIBRATE, call: 'vibrateOnly' },
	{ name: WATCHDOG, call: 'watchdog' }
] as const)('"$name" shows the host value and sends a change', async ({ name, call: callName }) => {
	const call = fakeHost();
	host.setInfo({ platform: 'android', version: '', can: [callName] });
	host.setSwitch(callName, true);
	render(SettingsPage);
	expect(box(name)).toBeChecked();
	await userEvent.click(box(name));
	expect(call).toHaveBeenCalledWith(callName, { on: false });
	expect(box(name)).not.toBeChecked();
	await userEvent.click(box(name));
	await vi.waitFor(() => {
		expect(box(name)).toBeChecked();
	});
	expect(call).toHaveBeenLastCalledWith(callName, { on: true });
});

test('the bubble turns back off when the host does not allow it', async () => {
	const call = fakeHost();
	host.setInfo({ platform: 'android', version: '', can: ['bubble'] });
	render(SettingsPage);
	await userEvent.click(box(BUBBLE));
	expect(call).toHaveBeenCalledWith('bubble', { on: true });
	await vi.waitFor(() => {
		expect(box(BUBBLE)).not.toBeChecked();
	});
});

test('keep awake goes to the host when it offers keepAwake, leaving the page’s own setting', async () => {
	const call = fakeHost();
	host.setInfo({ platform: 'android', version: '', can: ['keepAwake'] });
	render(SettingsPage);
	await userEvent.click(box(AWAKE));
	expect(call).toHaveBeenCalledWith('keepAwake', { on: true });
	await vi.waitFor(() => {
		expect(box(AWAKE)).toBeChecked();
	});
	expect(host.switches.keepAwake).toBe(true);
	expect(keepAwake.enabled).toBe(false);
});
