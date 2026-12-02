// What the report's buttons do: read the hardware (once more when nothing came back), copy the Minimal lines.
import { errorMessage, sleep } from '@agoldenhub/types';
import type { Report } from '#lib/contract/index.js';
import { readHardware } from './bridge.js';
import { RETRY_MS } from './presets.js';
import { report } from './report.svelte.js';

/** Scans; answers the new report (null when the scan failed). A scan on its way is not started twice. */
export async function scan(now: () => Date = () => new Date()): Promise<Report | null> {
	if (report.scanning) return null;
	report.status = { kind: 'reading' };
	try {
		let read = await readHardware();
		if (!read) {
			// a reader that didn't answer in time, a device busy waking up: one more try before saying so
			report.status = { kind: 'again' };
			await sleep(RETRY_MS);
			read = await readHardware();
		}
		if (!read) {
			report.status = { kind: 'nothing' };
			return null;
		}
		report.report = read;
		report.at = now();
		report.status = { kind: 'idle' };
		return read;
	} catch (error) {
		report.status = { kind: 'failed', why: errorMessage(error) };
		return null;
	}
}

/** puts the lines on the clipboard; false when the browser refused */
export async function copyLines(lines: readonly string[]): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(lines.join('\n'));
		return true;
	} catch {
		return false;
	}
}

/** opens a part's page in the system browser (the hosts send every web page there) */
export function openLink(url: string): void {
	window.open(url, '_blank', 'noopener');
}
