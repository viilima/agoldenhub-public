// One search while it runs (and after): what it was asked about, its engines' chips, how far it is, the copies found.
// Only state: the host calls are in actions.ts.
import type { EngineId } from '#lib/components/options/index.js';
import type { Found } from '#lib/match/index.js';
import type { Input } from '../types.js';
import type { Chip, ImageJob, Limits, PageJob } from './model.js';
import { type Job, Queue } from './queue.js';

export class Run {
	readonly input: Input;
	readonly lim: Limits;
	/** when it started (ms) */
	readonly t0: number;
	/** how long it took (ms), once done */
	took = 0;
	/** jobs being fetched now */
	active = 0;
	/** when it first finished (ms), its History entry's id; 0 before */
	historyAt = 0;

	on = $state(true);
	stopped = $state(false);
	chips = $state<Partial<Record<EngineId, Chip>>>({});
	found = $state.raw<Found[]>([]);
	doneImgs = $state(0);
	donePages = $state(0);
	/** pictures waiting */
	queued = $state(0);
	/** engines not done yet */
	enginesLeft = $state(0);

	readonly #queue = new Queue();

	constructor(input: Input, lim: Limits, t0: number) {
		this.input = input;
		this.lim = lim;
		this.t0 = t0;
	}

	addImage(job: ImageJob): void {
		this.#queue.addImage(job);
		this.queued = this.#queue.images;
	}

	/** false when the page was already queued */
	addPage(job: PageJob): boolean {
		return this.#queue.addPage(job);
	}

	/** The next job to fetch, or null. */
	take(pagesOn: boolean): Job | null {
		const job = this.#queue.take({
			active: this.active,
			doneImgs: this.doneImgs,
			donePages: this.donePages,
			lim: this.lim,
			pagesOn
		});
		this.queued = this.#queue.images;
		return job;
	}

	/** Lists a copy, once per `key` (its size and file length). */
	addFound(copy: Found, key: string): void {
		if (this.#queue.isNewCopy(key)) this.found = [...this.found, copy];
	}

	setChip(id: EngineId, chip: Chip): void {
		this.chips[id] = chip;
	}
}
