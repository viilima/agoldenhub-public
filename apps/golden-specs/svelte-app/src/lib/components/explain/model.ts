// ✨ Explain it's logic: the report as plain text at the Detailed level, and the request that sends it. Pure.
// The released app sent its TXT export made at level 2; this compact text may be merged with components/exports' TXT.
import type { Report } from '#lib/contract/index.js';
import { deviceLine, visibleSections } from '#lib/components/report/index.js';
import {
	EXPLAIN_LEVEL,
	MAX_TOKENS,
	MODEL,
	QUESTION_AFTER,
	QUESTION_BEFORE,
	TEXT_MAX
} from './presets.js';

/** "Corsair" after a part's name when the name doesn't already say it */
const vendorOf = (name: string, vendor: string): string =>
	vendor && !name.toLowerCase().includes(vendor.toLowerCase()) ? ` (${vendor})` : '';

/**
 * The report at the Detailed level as plain text: the device's line (not its name: the computer's name is personal
 * and Claude doesn't need it), then each section's title, its parts'
 * names and their "label: value" fields. Cut at TEXT_MAX characters.
 */
export function reportText(report: Report): string {
	const lines: string[] = [];
	const head = [deviceLine(report.device)].filter(Boolean);
	lines.push(...head);
	for (const section of visibleSections(report, EXPLAIN_LEVEL)) {
		lines.push('', `== ${section.title} ==`);
		for (const part of section.parts) {
			lines.push(part.name + vendorOf(part.name, part.vendor));
			for (const [label, value] of part.fields) lines.push(`  ${label}: ${value}`);
		}
	}
	return lines.join('\n').trim().slice(0, TEXT_MAX);
}

/** the Messages API request asking Claude to explain the report's text */
export const explainRequest = (text: string): Record<string, unknown> => ({
	model: MODEL,
	max_tokens: MAX_TOKENS,
	messages: [{ role: 'user', content: QUESTION_BEFORE + text + QUESTION_AFTER }]
});
