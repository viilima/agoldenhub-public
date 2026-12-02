// What a host must have for each call the page makes (docs/host-bridge.md): a name in `info`'s `can`, or, for the
// calls every Android app answers, the platform.

export type Platform = 'win32' | 'linux' | 'android';
export const PLATFORMS = ['win32', 'linux', 'android'] as const satisfies readonly Platform[];

/** the host's switches in Settings: `call(name, { on? })` answers `{ on }` */
export type HostSwitch = 'keepAwake' | 'watchdog' | 'bubble' | 'vibrateOnly';
export const HOST_SWITCHES = [
	'keepAwake',
	'watchdog',
	'bubble',
	'vibrateOnly'
] as const satisfies readonly HostSwitch[];

/** every call the page makes after `info` */
export type HostCall =
	| HostSwitch
	| 'alarms'
	| 'timerState'
	| 'alarmSound'
	| 'flash'
	| 'notifications'
	| 'takeDismiss'
	| 'raise';

type Need = { readonly can: string } | { readonly platform: Platform };

export const NEEDS = {
	alarms: { can: 'nativeAlarms' },
	alarmSound: { can: 'nativeAlarms' },
	timerState: { platform: 'android' },
	flash: { platform: 'android' },
	takeDismiss: { platform: 'android' },
	notifications: { can: 'notifications' },
	keepAwake: { can: 'keepAwake' },
	watchdog: { can: 'watchdog' },
	bubble: { can: 'bubble' },
	vibrateOnly: { can: 'vibrateOnly' },
	raise: { can: 'raise' }
} as const satisfies Record<HostCall, Need>;

/** the id the host knows the random timer by (timerState, ffStopFromBubble) */
export const RANDOM_ID = 'random';
