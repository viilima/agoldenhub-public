// The way in to the native feature from outside this folder: App.svelte calls startNative() once; host.ts puts the
// three ff* functions on window; Settings shows the host's rows from `host` and changes them through setHostSwitch;
// the alarms card shows NotificationsWarning.
export { default as NotificationsWarning } from './NotificationsWarning.svelte';
export { ffDismissDone, ffNotifCheck, ffStopFromBubble, setHostSwitch } from './actions.js';
export { host } from './host.svelte.js';
export type { HostInfo } from './model.js';
export type { HostSwitch, Platform } from './presets.js';
export { startNative } from './start.js';
