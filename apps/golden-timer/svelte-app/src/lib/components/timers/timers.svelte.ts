// The custom timers: several at once, each counting down from timestamps (what is left is endAt - now, `now` from the
// one clock), one entry each in the timer log. They go on while the app is closed (`ff.tactive`): one due by then
// rings when the app starts. One one-shot timer waits for the soonest end; time's up does the ringing.
import { readJson, writeJson } from '@agoldenhub/page';
import { cryptoRandom, Timer } from '@agoldenhub/types';
import {
	ACTIVE_KEY,
	categories,
	clock,
	FORM_KEY,
	MAX_MS,
	PRESETS_KEY,
	timerLog
} from '#lib/state/index.js';
import { keepAwake, lit, timesUp } from '#lib/components/timesup/index.js';
import { randomTimer } from '#lib/components/random/index.js';
import {
	addTime,
	canStart,
	dueIds,
	type FormError,
	kindCategory,
	lengthMs,
	newId,
	newTimer,
	nextEnd,
	pauseTimer,
	readForm,
	resumeTimer,
	splitLength,
	type TimerStart
} from './model.js';
import { ADD_MS, CUSTOM_CATEGORY, type Kind, MAX_PRESETS, QUICK_LENGTHS } from './presets.js';
import {
	type ActiveTimer,
	activeToSave,
	alarmLogIds,
	parseActive,
	parseForm,
	parsePresets,
	type Preset,
	type SavedForm
} from './saved.js';

/** the clock and the wake lock know these timers by this name */
const HOLDER = 'timers';

export type LengthPart = 'tH' | 'tM' | 'tS';

class Timers {
	/** the custom timers going, oldest first (filled by `restore`) */
	list = $state.raw<readonly ActiveTimer[]>([]);
	presets = $state.raw<readonly Preset[]>([]);
	form = $state.raw<SavedForm>(parseForm(null));
	/** the typed custom name and note (not saved) */
	label = $state('');
	notes = $state('');
	error = $state<FormError | null>(null);
	/** the user chose a category: switching kinds keeps it (until a timer starts) */
	#catPicked = false;
	#rings = new Map<string, number>();
	#endTimer = new Timer();

	constructor() {
		this.load();
	}

	/** reads the presets and the New timer card from storage (at import; tests) */
	load(): void {
		this.presets = parsePresets(readJson(PRESETS_KEY));
		this.form = parseForm(readJson(FORM_KEY));
		this.label = '';
		this.notes = '';
		this.error = null;
		// a category saved that is not the kind's own was chosen by the user
		this.#catPicked = this.form.cat !== '' && this.form.cat !== kindCategory(this.form.kind);
	}

	/** what each card shows: the name and category of its log entry when there is one (the log page edits them) */
	shown = $derived(this.list.map((t) => this.#withEntry(t)));

	/** the chosen category, Custom when it was deleted (or none was ever chosen) */
	category = $derived.by(() => {
		const cat = this.form.cat || kindCategory(this.form.kind);
		return categories.list.some((c) => c.id === cat) ? cat : CUSTOM_CATEGORY;
	});

	/** log ids of the timers still counting (and of the alarms' ones kept in ff.tactive), for timerLog.settle */
	get logIds(): string[] {
		const own = this.list.filter((t) => t.state !== 'ringing').map((t) => t.id);
		return [...own, ...alarmLogIds(readJson(ACTIVE_KEY))];
	}

	/** Once, at start: the timers saved before the app closed go on; those due by now ring. */
	restore(now = Date.now()): void {
		for (const id of this.#rings.values()) timesUp.release(id);
		this.#rings.clear();
		this.list = parseActive(readJson(ACTIVE_KEY));
		for (const t of this.list) if (t.state === 'ringing') this.#ring(t);
		this.#update(now);
	}

	/** Starts a timer (New timer, a preset, the log's "again"). Returns its log id, or null when 20 already run. */
	start(start: TimerStart, now = Date.now()): string | null {
		if (!canStart(this.list.length)) {
			this.error = 'tooMany';
			return null;
		}
		const id = timerLog.start({ src: 'custom', ...start }, now);
		this.list = [...this.list, newTimer(id, start, now)];
		this.error = null;
		lit();
		this.#update(now);
		return id;
	}

	/** Start timer on the New timer card */
	startForm(now = Date.now(), random: () => number = cryptoRandom): void {
		const read = this.#read(random);
		if ('error' in read) {
			this.error = read.error;
			return;
		}
		if (this.start(read.timer, now) === null) return;
		this.label = '';
		this.notes = '';
		this.#catPicked = false;
	}

	savePreset(now = Date.now(), random: () => number = cryptoRandom): void {
		if (this.form.kind === 'random') return;
		const read = this.#read(random);
		if ('error' in read) {
			this.error = read.error;
			return;
		}
		if (this.presets.length >= MAX_PRESETS) {
			this.error = 'tooManyPresets';
			return;
		}
		const { label, cat, dur } = read.timer;
		this.#savePresets([...this.presets, { id: newId(now, random), label, cat, dur }]);
		this.error = null;
	}

	startPreset(id: string, now = Date.now()): void {
		const preset = this.presets.find((p) => p.id === id);
		if (preset) this.start({ label: preset.label, cat: preset.cat, dur: preset.dur }, now);
	}

	removePreset(id: string): void {
		this.#savePresets(this.presets.filter((p) => p.id !== id));
	}

	setKind(kind: Kind): void {
		const cat = this.#catPicked ? this.form.cat : kindCategory(kind);
		this.#saveForm({ ...this.form, kind, cat });
		this.error = null;
	}

	setCategory(cat: string): void {
		this.#catPicked = true;
		this.#saveForm({ ...this.form, cat });
	}

	/** an h/m/s input changed: more than 24 h becomes 24 h */
	setLength(part: LengthPart, value: string): void {
		const next = { ...this.form, [part]: value };
		this.#saveForm(lengthMs(next) > MAX_MS ? { ...next, ...splitLength(MAX_MS) } : next);
	}

	setQuickLength(seconds: (typeof QUICK_LENGTHS)[number]): void {
		this.#saveForm({ ...this.form, ...splitLength(seconds * 1000) });
		this.error = null;
	}

	pause(id: string, now = Date.now()): void {
		if (this.#change(id, (t) => pauseTimer(t, now), now)) timerLog.pause(id, now);
	}

	resume(id: string, now = Date.now()): void {
		if (this.#change(id, (t) => resumeTimer(t, now), now)) timerLog.resume(id, now);
	}

	addMinute(id: string, now = Date.now()): void {
		const t = this.list.find((each) => each.id === id);
		if (!t) return;
		const { timer, added } = addTime(t, ADD_MS, now);
		if (!added) return;
		timerLog.addTime(id, added);
		this.#change(id, () => timer, now);
	}

	cancel(id: string, now = Date.now()): void {
		if (!this.list.some((t) => t.id === id && t.state !== 'ringing')) return;
		timerLog.finish(id, 'cancelled', now);
		this.#remove(id, now);
	}

	/** Dismiss on a ringing card */
	dismiss(id: string, now = Date.now()): void {
		this.#silence(id);
		this.#remove(id, now);
	}

	/** Run again on a ringing card: the same name, category and length */
	again(id: string, now = Date.now()): void {
		const t = this.shown.find((each) => each.id === id);
		if (!t || t.state !== 'ringing') return;
		this.dismiss(id, now);
		this.start({ label: t.label, cat: t.cat, dur: t.dur }, now);
	}

	#read(random: () => number): ReturnType<typeof readForm> {
		return readForm(
			{
				...this.form,
				cat: this.category,
				label: this.label,
				notes: this.notes,
				range: randomTimer.range
			},
			(id) => categories.byId(id).name,
			random
		);
	}

	#withEntry(t: ActiveTimer): ActiveTimer {
		const entry = timerLog.get(t.id);
		return entry ? { ...t, label: entry.label, cat: entry.cat } : t;
	}

	/** one timer changed by `change`; false when there is no such timer or nothing changed */
	#change(id: string, change: (t: ActiveTimer) => ActiveTimer, now: number): boolean {
		const at = this.list.findIndex((t) => t.id === id);
		const before = this.list[at];
		if (!before) return false;
		const after = change(before);
		if (after === before) return false;
		this.list = this.list.with(at, after);
		this.#update(now);
		return true;
	}

	#remove(id: string, now: number): void {
		this.list = this.list.filter((t) => t.id !== id);
		this.#update(now);
	}

	/** rings what is due, waits for the next end, holds the clock while anything runs, saves */
	#update(now: number): void {
		const due = new Set(dueIds(this.list, now));
		if (due.size) {
			this.list = this.list.map((t) => (due.has(t.id) ? { ...t, state: 'ringing' } : t));
			for (const t of this.list) {
				if (!due.has(t.id)) continue;
				timerLog.finish(t.id, 'completed', t.endAt);
				this.#ring(t);
			}
		}
		const end = nextEnd(this.list);
		if (end === null) this.#endTimer.stop();
		else
			this.#endTimer.start(
				() => {
					this.#update(Date.now());
				},
				Math.max(0, end - now)
			);
		clock.hold(HOLDER, end !== null);
		keepAwake.hold(HOLDER, end !== null);
		writeJson(ACTIVE_KEY, activeToSave(this.shown, readJson(ACTIVE_KEY)));
	}

	#ring(t: ActiveTimer): void {
		const { id, label } = this.#withEntry(t);
		this.#rings.set(
			id,
			timesUp.ring({
				title: label,
				ondismiss: () => {
					this.#rings.delete(id);
					this.#remove(id, Date.now());
				}
			})
		);
	}

	#silence(id: string): void {
		const ring = this.#rings.get(id);
		if (ring !== undefined) timesUp.release(ring);
		this.#rings.delete(id);
	}

	#saveForm(form: SavedForm): void {
		this.form = form;
		writeJson(FORM_KEY, form);
	}

	#savePresets(presets: readonly Preset[]): void {
		this.presets = presets;
		writeJson(PRESETS_KEY, presets);
	}
}

export const timers = new Timers();
