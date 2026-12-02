// The badge on the "Timers & log" tab, as the earlier app showed it: how many timers are going (the random timer
// counted while it runs, is paused or rings), "!" flashing while any of them rings.

export interface TabBadge {
	badge?: string;
	alert?: boolean;
}

export function timersBadge(
	timers: readonly { state: string }[],
	randomPhase: 'idle' | 'running' | 'paused' | 'ringing'
): TabBadge {
	const random = randomPhase !== 'idle';
	const count = timers.length + (random ? 1 : 0);
	if (!count) return {};
	const ringing = randomPhase === 'ringing' || timers.some((t) => t.state === 'ringing');
	return ringing ? { badge: '!', alert: true } : { badge: String(count) };
}
