// `agn.s`: the one localStorage entry where aGoldenNoise has always kept everything (sound, history, speakers, length…),
// one JSON object. Each feature reads its own fields from it and checks them; writes are merged into it and saved a
// moment after the last change. Fields this version doesn't use are kept as they are, so going back to an older
// version still finds them.
import { readJson, writeJson } from '@agoldenhub/page';
import { isRecord, Timer } from '@agoldenhub/types';

export const STORED_KEY = 'agn.s';
/** a burst of changes (a slider being dragged) is written once */
export const SAVE_DELAY_MS = 400;

let record: Record<string, unknown> | null = null;
const timer = new Timer();

/** What `agn.s` holds (read once); unchecked: each feature narrows its own fields. */
export function stored(): Readonly<Record<string, unknown>> {
	if (!record) {
		const raw = readJson(STORED_KEY);
		record = isRecord(raw) ? { ...raw } : {};
	}
	return record;
}

/** Merges these fields in and saves soon. A field set to undefined is removed. */
export function store(fields: Record<string, unknown>): void {
	const into = { ...stored() };
	for (const [key, value] of Object.entries(fields)) {
		if (value === undefined) delete into[key];
		else into[key] = value;
	}
	record = into;
	timer.start(flush, SAVE_DELAY_MS);
}

/** Saves now what is waiting (when the page is closing). */
export function flush(): void {
	timer.stop();
	if (record) writeJson(STORED_KEY, record);
}
