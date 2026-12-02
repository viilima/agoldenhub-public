// The random timer: a length picked at random between Shortest and Longest, counting down from timestamps (what is
// left is endAt - now, `now` from the one clock). It survives a reload (`ff.rnd`) and rings through time's up.
import { read, readJson, writeJson } from '@agoldenhub/page';
import { Timer } from '@agoldenhub/types';
import { cryptoRandom } from '@agoldenhub/types';
import { clock, timerLog } from '#lib/state/index.js';
import { keepAwake, lit, timesUp } from '#lib/components/timesup/index.js';
import {
	callAnswer,
	estimatedEnd,
	formatMs,
	fusePercent,
	leftMs,
	normalize,
	type Phase,
	pickTotal,
	rangeSeconds,
	restoredPhase,
	split,
	toggleAction
} from './model.js';
import { ADD_MS, LOG_CATEGORY, LOG_LABEL, type QuickRange, REPEAT_AFTER_MS } from './presets.js';
import {
	AUTO_KEY,
	AUTO_OFF_KEY,
	HIDE_KEY,
	parseAuto,
	parseHide,
	parseRange,
	parseRun,
	RANGE_KEY,
	type RangeSettings,
	rangeToSave,
	RUN_KEY
} from './saved.js';
import { texts } from './texts.js';

/** what the status line says; the words come from texts.ts */
type Status =
	| { readonly kind: 'idle' | 'paused' }
	| { readonly kind: 'lit' | 'resumed' | 'still' | 'added'; readonly at: number }
	| { readonly kind: 'time'; readonly total: number };

export type RangePart = 'minM' | 'minS' | 'maxM' | 'maxS';

/** the clock and the wake lock know this timer by this name */
const HOLDER = 'random';

class RandomTimer {
	range = $state.raw<RangeSettings>(parseRange(readJson(RANGE_KEY)));
	/** keep the time secret: ??:?? and a fuse that only crawls */
	hide = $state(parseHide(readJson(HIDE_KEY)));
	/** start it when you win your call */
	auto = $state(parseAuto(readJson(AUTO_KEY)));
	phase = $state<Phase>('idle');
	endAt = $state(0);
	remain = $state(0);
	total = $state(0);
	/** goes up each time the panel should come into view and glow (you won your call) */
	calls = $state(0);
	#status = $state.raw<Status>({ kind: 'idle' });
	#rounds = 0;
	/** when it started, while never paused (for "Est. done") */
	#startedAt: number | null = null;
	#log: string | null = null;
	#owner: string | null = null;
	#ringId = 0;
	#endTimer = new Timer();
	#repeatTimer = new Timer();

	/** ms left */
	left = $derived(leftMs({ phase: this.phase, endAt: this.endAt, remain: this.remain }, clock.now));

	digits = $derived.by(() => {
		if (this.phase === 'ringing') return formatMs(0);
		if (this.hide) return texts.secret;
		return this.phase === 'idle' ? texts.blank : formatMs(this.left);
	});

	/** the fuse: how much is left (0–100), or `mystery` (a crawling fuse) while the time is secret */
	fuse = $derived.by(() => {
		if (this.phase === 'ringing') return { percent: 0, mystery: false };
		if (this.phase === 'idle') return { percent: 100, mystery: false };
		if (this.hide) return { percent: 100, mystery: true };
		return { percent: fusePercent(this.left, this.total), mystery: false };
	});

	statusText = $derived.by(() => {
		const status = this.#status;
		const at = (time: number): number | null => (this.hide ? null : time);
		switch (status.kind) {
			case 'idle': {
				const [from, to] = rangeSeconds(this.range);
				return texts.idle(formatMs(from * 1000), formatMs(to * 1000));
			}
			case 'paused':
				return texts.paused;
			case 'time':
				return texts.time(formatMs(status.total));
			default:
				return texts[status.kind](at(status.at));
		}
	});

	/** the Start button's word */
	get startLabel(): string {
		return texts[toggleAction(this.phase) === 'stop' ? 'dismiss' : toggleAction(this.phase)];
	}

	/** what Start (and Enter) does: start, pause, resume, or dismiss when it rings */
	toggle(now = Date.now()): void {
		const action = toggleAction(this.phase);
		if (action === 'stop') this.stop();
		else if (action === 'pause') this.pause(now);
		else if (action === 'resume') this.resume(now);
		else this.start(now);
	}

	start(now = Date.now(), random: () => number = cryptoRandom): void {
		this.#silence();
		lit();
		this.total = pickTotal(rangeSeconds(this.range), random);
		this.endAt = now + this.total;
		this.remain = 0;
		this.phase = 'running';
		this.#rounds++;
		this.#startedAt = now;
		this.#log = timerLog.start(
			{ src: 'random', label: LOG_LABEL, cat: LOG_CATEGORY, dur: this.total },
			now
		);
		this.#owner = null;
		this.#status = { kind: 'lit', at: this.#estimate() };
		this.#run(now);
	}

	pause(now = Date.now()): void {
		if (this.phase !== 'running') return;
		this.remain = Math.max(0, this.endAt - now);
		this.phase = 'paused';
		this.#startedAt = null;
		this.#status = { kind: 'paused' };
		timerLog.pause(this.#log, now);
		this.#halt();
		this.#save();
	}

	resume(now = Date.now()): void {
		if (this.phase !== 'paused') return;
		this.endAt = now + this.remain;
		this.phase = 'running';
		timerLog.resume(this.#log, now);
		this.#status = { kind: 'resumed', at: this.#estimate() };
		this.#run(now);
	}

	/** Stop (or Dismiss while it rings): back to the range */
	stop(now = Date.now()): void {
		this.#silence();
		this.#halt();
		// a timer stopped before it rang was cancelled; one that rang is already in the log as finished
		timerLog.finish(this.#log, 'cancelled', now);
		this.#log = null;
		this.phase = 'idle';
		this.#status = { kind: 'idle' };
		this.#save();
	}

	/** "+1 min" (the timer's card in the Running list) */
	addMinute(now = Date.now()): void {
		if (this.phase !== 'running' && this.phase !== 'paused') return;
		this.total += ADD_MS;
		timerLog.addTime(this.#log, ADD_MS);
		if (this.phase === 'paused') {
			this.remain += ADD_MS;
			this.#save();
			return;
		}
		this.endAt += ADD_MS;
		this.#status = { kind: 'added', at: this.#estimate() };
		this.#run(now);
	}

	/**
	 * You won your call (coin or die): the panel comes into view and glows, and the timer starts when `auto` is on and
	 * none is going yet.
	 */
	answerCall(now = Date.now()): 'started' | 'ready' | 'busy' {
		this.show();
		const answer = callAnswer(this.phase, this.auto);
		if (answer === 'started') this.start(now);
		return answer;
	}

	/** its entry in the timer log while it runs or is paused (the log settles every other running entry at start) */
	get logId(): string | null {
		return this.#log;
	}

	/** brings the panel into view and makes it glow (the panel does it when this goes up) */
	show(): void {
		this.calls++;
	}

	/** Once, at start: the one-time switch-off of `ff.auto`, then a timer saved before a reload goes on. */
	restore(now = Date.now()): void {
		if (!readJson(AUTO_OFF_KEY)) {
			writeJson(AUTO_KEY, false);
			writeJson(AUTO_OFF_KEY, true);
			this.auto = false;
		}
		if (this.phase !== 'idle') return;
		const saved = parseRun(readJson(RUN_KEY));
		const phase = saved && restoredPhase(saved, now);
		if (!saved || !phase) {
			// ended while the app was closed, or unreadable: forgotten
			const raw = read(RUN_KEY);
			if (raw !== null && raw !== 'null') writeJson(RUN_KEY, null);
			return;
		}
		this.total = saved.total;
		this.#rounds = saved.rounds || this.#rounds;
		this.#log = saved.log;
		this.#owner = saved.owner;
		this.#startedAt = null;
		this.endAt = saved.endAt;
		this.remain = saved.remain;
		this.phase = phase;
		if (phase === 'paused') {
			this.#status = { kind: 'paused' };
			return;
		}
		this.#status = { kind: 'still', at: this.#estimate() };
		this.#run(now);
	}

	setPart(part: RangePart, value: number): void {
		const next = { ...this.range, [part]: value };
		const shortest = normalize(next.minM, next.minS);
		const longest = normalize(next.maxM, next.maxS);
		this.range = {
			...next,
			minM: shortest.minutes,
			minS: shortest.seconds,
			maxM: longest.minutes,
			maxS: longest.seconds
		};
		this.#saveRange();
	}

	setQuick(quick: QuickRange): void {
		const from = split(quick.from);
		const to = split(quick.to);
		this.range = {
			...this.range,
			minM: from.minutes,
			minS: from.seconds,
			maxM: to.minutes,
			maxS: to.seconds
		};
		this.#saveRange();
	}

	setRepeat(on: boolean): void {
		this.range = { ...this.range, repeat: on };
		this.#saveRange();
	}

	setHide(on: boolean): void {
		this.hide = on;
		writeJson(HIDE_KEY, on);
		this.#saveRange();
	}

	setAuto(on: boolean): void {
		this.auto = on;
		writeJson(AUTO_KEY, on);
	}

	#estimate(): number {
		return estimatedEnd({ startedAt: this.#startedAt, total: this.total, endAt: this.endAt });
	}

	/** counting down from `now`: it rings at endAt; the clock and the wake lock follow it */
	#run(now: number): void {
		this.#endTimer.start(
			() => {
				this.#ring();
			},
			Math.max(0, this.endAt - now)
		);
		clock.hold(HOLDER, true);
		keepAwake.hold(HOLDER, true);
		this.#save();
	}

	#halt(): void {
		this.#endTimer.stop();
		clock.hold(HOLDER, false);
		keepAwake.hold(HOLDER, false);
	}

	#ring(): void {
		this.#halt();
		timerLog.finish(this.#log, 'completed', this.endAt);
		this.#log = null;
		this.phase = 'ringing';
		this.#status = { kind: 'time', total: this.total };
		this.#save();
		this.#ringId = timesUp.ring({
			title: texts.title,
			ondismiss: () => {
				this.#ringId = 0;
				this.stop();
			}
		});
		if (this.range.repeat)
			this.#repeatTimer.start(() => {
				if (this.phase === 'ringing') this.start();
			}, REPEAT_AFTER_MS);
	}

	/** stops ringing (and a repeat waiting to start) */
	#silence(): void {
		this.#repeatTimer.stop();
		if (this.#ringId) timesUp.release(this.#ringId);
		this.#ringId = 0;
	}

	#save(): void {
		const going = this.phase === 'running' || this.phase === 'paused';
		writeJson(
			RUN_KEY,
			going
				? {
						state: this.phase,
						endAt: this.endAt,
						remain: this.remain,
						total: this.total,
						log: this.#log,
						owner: this.#owner,
						rounds: this.#rounds
					}
				: null
		);
	}

	#saveRange(): void {
		writeJson(RANGE_KEY, rangeToSave(this.range, this.hide));
	}
}

export const randomTimer = new RandomTimer();
