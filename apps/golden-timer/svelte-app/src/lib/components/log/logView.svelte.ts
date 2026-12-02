// What the log page shows: the view (log or archive), the filters, how many entries, the folded and named days and the
// charts' periods. The category filter, the days and the periods are saved at once (saved.ts); the rest starts over
// with each launch, as in the earlier app.
import { readJson, writeJson } from '@agoldenhub/page';
import {
	type HistRange,
	type LogView,
	PAGE_SIZE,
	type PieRange,
	type StatusFilter
} from './presets.js';
import {
	COLLAPSED_KEY,
	DAY_NAMES_KEY,
	FCATS_KEY,
	HIST_RANGE_KEY,
	parseCollapsed,
	parseDayNames,
	parseFilterCats,
	parseHistRange,
	parsePieRange,
	PIE_RANGE_KEY
} from './saved.js';

class LogViewState {
	view = $state<LogView>('log');
	query = $state('');
	status = $state<StatusFilter>('');
	/** category ids shown; empty is all */
	cats = $state.raw<readonly string[]>([]);
	/** how many entries the list shows */
	shown = $state(PAGE_SIZE);
	collapsed = $state.raw<Readonly<Record<string, true>>>({});
	dayNames = $state.raw<Readonly<Record<string, string>>>({});
	histRange = $state<HistRange>('7');
	pieRange = $state<PieRange>('day');
	/** the answer to the last button pressed */
	message = $state('');

	constructor() {
		this.load();
	}

	/** reads what is saved (at start, and in tests) */
	load(): void {
		this.view = 'log';
		this.query = '';
		this.status = '';
		this.shown = PAGE_SIZE;
		this.message = '';
		this.cats = parseFilterCats(readJson(FCATS_KEY));
		this.collapsed = parseCollapsed(readJson(COLLAPSED_KEY));
		this.dayNames = parseDayNames(readJson(DAY_NAMES_KEY));
		this.histRange = parseHistRange(readJson(HIST_RANGE_KEY));
		this.pieRange = parsePieRange(readJson(PIE_RANGE_KEY));
	}

	setView(view: LogView): void {
		this.view = view;
		this.shown = PAGE_SIZE;
		this.message = '';
	}

	setQuery(query: string): void {
		this.query = query;
		this.shown = PAGE_SIZE;
	}

	setStatus(status: StatusFilter): void {
		this.status = status;
		this.shown = PAGE_SIZE;
	}

	setCats(cats: readonly string[]): void {
		this.cats = [...new Set(cats)];
		this.shown = PAGE_SIZE;
		writeJson(FCATS_KEY, this.cats);
	}

	more(): void {
		this.shown += PAGE_SIZE;
	}

	toggleDay(key: string): void {
		const next = { ...this.collapsed };
		if (next[key]) delete next[key];
		else next[key] = true;
		this.collapsed = next;
		writeJson(COLLAPSED_KEY, next);
	}

	/** a day's name; empty takes it away */
	nameDay(key: string, name: string): void {
		const next = { ...this.dayNames };
		const n = name.trim();
		if (n) next[key] = n;
		else delete next[key];
		this.dayNames = next;
		writeJson(DAY_NAMES_KEY, next);
	}

	setHistRange(range: HistRange): void {
		this.histRange = range;
		writeJson(HIST_RANGE_KEY, range);
	}

	setPieRange(range: PieRange): void {
		this.pieRange = range;
		writeJson(PIE_RANGE_KEY, range);
	}

	say(message: string): void {
		this.message = message;
	}
}

export const logView = new LogViewState();
