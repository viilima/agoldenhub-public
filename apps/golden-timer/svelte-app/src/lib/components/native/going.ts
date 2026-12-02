// What is going on the page, read from the timers' state in the shape model.ts takes. Read inside an effect, every
// value it reads is tracked.
import { randomTimer } from '#lib/components/random/index.js';
import { timers } from '#lib/components/timers/index.js';
import { timerLog } from '#lib/state/index.js';
import type { Going } from './model.js';
import { texts } from './texts.js';

export function going(): Going {
	return {
		random: {
			phase: randomTimer.phase,
			endAt: randomTimer.endAt,
			remain: randomTimer.remain,
			label: timerLog.get(randomTimer.logId)?.label ?? texts.randomTimer
		},
		// the names the log page may have changed
		timers: timers.shown,
		hide: randomTimer.hide
	};
}
