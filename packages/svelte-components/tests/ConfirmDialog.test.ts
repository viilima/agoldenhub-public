import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import ConfirmDialog from '../src/ConfirmDialog.svelte';
import { text } from './snippets.js';

const ask = (extra: Partial<{ cancelText: string }> = {}) => {
	const onanswer = vi.fn<(yes: boolean) => void>();
	render(ConfirmDialog, {
		props: {
			title: 'Turn it on?',
			confirmText: 'Turn it on',
			onanswer,
			children: text('It asks every time.'),
			...extra
		}
	});
	return onanswer;
};

afterEach(() => {
	document.body.innerHTML = '';
});

describe('ConfirmDialog', () => {
	test('a dialog named by its title, with the question inside', () => {
		ask();
		const dialog = screen.getByRole('dialog', { name: 'Turn it on?' });
		expect(dialog).toContainElement(screen.getByText('It asks every time.'));
	});

	test('Cancel has the focus, so Enter alone never says yes', async () => {
		ask();
		await vi.waitFor(() => {
			expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
		});
	});

	test('the confirm button answers yes', async () => {
		const onanswer = ask();
		await userEvent.click(screen.getByRole('button', { name: 'Turn it on' }));
		expect(onanswer).toHaveBeenCalledExactlyOnceWith(true);
	});

	test('Cancel, ✕ and Esc answer no', async () => {
		const onanswer = ask();
		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
		await userEvent.click(screen.getByRole('button', { name: 'Close' }));
		await userEvent.keyboard('{Escape}');
		expect(onanswer.mock.calls).toEqual([[false], [false], [false]]);
	});

	test('its own words for Cancel', () => {
		ask({ cancelText: 'Not now' });
		expect(screen.getByRole('button', { name: 'Not now' })).toBeInTheDocument();
	});
});
