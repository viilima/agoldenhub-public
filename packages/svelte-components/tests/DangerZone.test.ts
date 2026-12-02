import type { DangerBridge } from '@agoldenhub/page';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import DangerZone from '../src/DangerZone.svelte';
import { dangerTexts } from '../src/danger-texts.js';

const texts = dangerTexts(false);

test('no host (a plain browser): nothing is drawn', () => {
	const { container } = render(DangerZone, { props: { bridge: null, texts } });
	expect(container.querySelector('.agd-card')).toBeNull();
});

test('folded until opened; then the buttons the host offers, each pressed 3 times', async () => {
	const bridge: DangerBridge = {
		info: () => Promise.resolve({ can: { reset: true } }),
		run: vi.fn<DangerBridge['run']>(() => Promise.resolve({ ok: true }))
	};
	render(DangerZone, { props: { bridge, texts } });
	const head = screen.getByRole('button', { name: /Danger zone/ });
	expect(head).toHaveAttribute('aria-expanded', 'false');
	await userEvent.click(head);
	expect(head).toHaveAttribute('aria-expanded', 'true');
	const reset = await screen.findByRole('button', { name: 'Reset the app' });
	await userEvent.click(reset);
	expect(reset).toHaveTextContent('Press 2 more times');
	await userEvent.click(reset);
	await userEvent.click(reset);
	expect(bridge.run).toHaveBeenCalledExactlyOnceWith('reset');
});
