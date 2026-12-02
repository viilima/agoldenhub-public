// The report on screen: the last scan, when it was made, whether a scan is on its way, and the level shown.
import type { Report } from '#lib/contract/index.js';
import { store, stored } from '#lib/state/index.js';
import { type Level, LEVEL_KEY } from './presets.js';
import { parseLevel } from './saved.js';

export type ScanStatus =
	| { readonly kind: 'idle' }
	| { readonly kind: 'reading' }
	| { readonly kind: 'again' }
	| { readonly kind: 'nothing' }
	| { readonly kind: 'failed'; readonly why: string };

class ReportState {
	report = $state.raw<Report | null>(null);
	/** when the report was read */
	at = $state.raw<Date | null>(null);
	status = $state.raw<ScanStatus>({ kind: 'idle' });
	level = $state<Level>(parseLevel(undefined));

	get scanning(): boolean {
		return this.status.kind === 'reading' || this.status.kind === 'again';
	}

	/** the saved level, once before the first render */
	load(): void {
		this.level = parseLevel(stored(LEVEL_KEY));
	}

	setLevel(level: Level): void {
		this.level = level;
		store(LEVEL_KEY, level);
	}
}

export const report = new ReportState();
