import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import ClaudeSettings from '#lib/components/explain/ClaudeSettings.svelte';
import ExplainButton from '#lib/components/explain/ExplainButton.svelte';
import ExplainCard from '#lib/components/explain/ExplainCard.svelte';
import { explain } from '#lib/components/explain/explain.svelte.js';
import { claudeKey } from '#lib/components/explain/key.js';
import { report } from '#lib/components/report/report.svelte.js';
import { pc } from '../../support/reports.js';

// the state modules are shared by every test here: put them back by hand
beforeEach(async () => {
	explain.status = { kind: 'idle' };
	report.report = null;
	localStorage.clear();
	await claudeKey().save('');
});
afterEach(() => {
	delete window.HUBW;
});

function both() {
	render(ExplainButton);
	render(ExplainCard);
	return screen.getByRole('button', { name: '✨ Explain it' });
}

test('nothing shows under the report before the first press', () => {
	render(ExplainCard);
	expect(screen.queryByRole('status')).toBeNull();
});

test('before the scan is done: wait for it', async () => {
	await userEvent.click(both());
	expect(screen.getByRole('status')).toHaveTextContent('Wait for the scan to finish.');
});

test('without a key: a line says where to add one', async () => {
	report.report = pc;
	await userEvent.click(both());
	expect(screen.getByRole('status')).toHaveTextContent(
		'Add your Claude API key first, under Settings → Claude.'
	);
});

test("inside the app, Claude's take shows as text, bold and bullets", async () => {
	window.HUBW = {
		call: vi.fn((name: string) =>
			Promise.resolve(
				name === 'httpPost'
					? {
							status: 200,
							body: JSON.stringify({
								content: [{ type: 'text', text: 'A **fast** PC.\n- <b>big</b> GPU' }]
							})
						}
					: { safe: true }
			)
		)
	};
	await claudeKey().save('sk-ant-x');
	report.report = pc;
	await userEvent.click(both());
	expect(await screen.findByText("✨ Claude's take")).toBeInTheDocument();
	expect(screen.getByText('fast').tagName).toBe('B');
	// Claude's text is never markup
	expect(screen.getByRole('listitem')).toHaveTextContent('<b>big</b> GPU');
});

test('a failure is said in words', () => {
	explain.status = { kind: 'failed', why: 'Claude is busy right now. Try again in a minute.' };
	render(ExplainCard);
	expect(screen.getByRole('status')).toHaveTextContent(
		"Claude couldn't explain it: Claude is busy right now. Try again in a minute."
	);
});

test('Settings → Claude has the key field and says what the key is for', () => {
	render(ClaudeSettings);
	expect(screen.getByText('Claude')).toBeInTheDocument();
	expect(screen.getByText(/Explain it sends the report at the Detailed level/)).toBeInTheDocument();
});
