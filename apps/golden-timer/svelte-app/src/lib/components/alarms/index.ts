// The way in to the alarms from outside this folder: the Alarms card, and the alarms themselves. App calls
// alarms.restore() once at start, before timers.restore(); the host sync asks alarms.nativeList(now) and
// alarms.dismissDue(upTo).
export { default as AlarmsCard } from './AlarmsCard.svelte';
export { alarms } from './alarms.svelte.js';
export type { HostAlarm } from './model.js';
