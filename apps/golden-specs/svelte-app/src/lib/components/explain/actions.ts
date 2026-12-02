// What ✨ Explain it does: Claude reads the report at the Detailed level and explains the device in plain words.
// Inside the app the host sends the request (httpPost); in a plain browser the page sends it itself.
import { claude, ClaudeError, hostTransport } from '@agoldenhub/page';
import { errorMessage, isKeyOf } from '@agoldenhub/types';
import { call, hasHost } from '#lib/bridge.js';
import { report } from '#lib/components/report/index.js';
import { explain } from './explain.svelte.js';
import { loadedKey } from './key.js';
import { explainRequest, reportText } from './model.js';
import { APP_NAME } from './presets.js';
import { texts } from './texts.js';

/** why Claude gave no answer, in this page's language (Claude's errors by their code) */
function failure(error: unknown): string {
	if (!(error instanceof ClaudeError)) return errorMessage(error);
	const { code, reason } = error;
	if (isKeyOf(texts.claudeErrors, code)) return texts.claudeErrors[code];
	return reason || texts.failedStatus(code.replace(/^http:/, ''));
}

/** asks Claude about the report on screen; a question on its way is not asked twice */
export async function explainReport(): Promise<void> {
	if (explain.busy) return;
	const shown = report.report;
	if (!shown) {
		explain.status = { kind: 'waitScan' };
		return;
	}
	explain.status = { kind: 'reading' };
	const key = await loadedKey();
	const ai = claude(hasHost() ? { key, transport: hostTransport(call) } : { key });
	if (!ai.ready()) {
		explain.status = { kind: 'needKey' };
		return;
	}
	try {
		const answer = await ai.ask(APP_NAME, explainRequest(reportText(shown)));
		const blocks = ai.markdownToHtml(ai.replyText(answer));
		explain.status = blocks.length
			? { kind: 'answer', blocks }
			: { kind: 'failed', why: texts.claudeErrors.unreadable };
	} catch (error) {
		explain.status = { kind: 'failed', why: failure(error) };
	}
}
