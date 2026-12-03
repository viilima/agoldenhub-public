import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import Modal from '../src/Modal.svelte';
import { html, text } from './snippets.js';

const open = (extra: Partial<{ actions: ReturnType<typeof text>; wide: boolean }> = {}) => {
	const onclose = vi.fn();
	const result = render(Modal, {
		props: { title: 'Delete it?', onclose, children: text('It goes for good.'), ...extra }
	});
	return { onclose, ...result };
};

afterEach(() => {
	document.body.innerHTML = '';
});

describe('Modal', () => {
	test('is a native dialog, open as a modal, named by its title', () => {
		open();
		const dialog = screen.getByRole('dialog', { name: 'Delete it?' });
		expect(dialog).toBeInstanceOf(HTMLDialogElement);
		expect(dialog).toHaveAttribute('open');
		expect(dialog).not.toHaveAttribute('id');
		expect(screen.getByRole('heading', { name: 'Delete it?' })).toBeInTheDocument();
		expect(dialog).toContainElement(screen.getByText('It goes for good.'));
	});

	test('two modals get different title ids', () => {
		open();
		open();
		const ids = screen
			.getAllByRole('dialog')
			.map((dialog) => dialog.getAttribute('aria-labelledby'));
		expect(new Set(ids).size).toBe(2);
	});

	test('actions show only when given', () => {
		const { container, unmount } = open();
		expect(container.querySelector('.actions')).toBeNull();
		unmount();
		open({ actions: html('<button type="button">Yes</button>') });
		expect(screen.getByRole('button', { name: 'Yes' }).parentElement).toHaveClass('actions');
	});

	test('wide widens the box', () => {
		const { container } = open({ wide: true });
		expect(container.querySelector('.box')).toHaveClass('wide');
	});

	test('the ✕ button closes it', async () => {
		const { onclose } = open();
		await userEvent.click(screen.getByRole('button', { name: 'Close' }));
		expect(onclose).toHaveBeenCalledOnce();
	});

	test('Escape closes it, and nothing else on the page sees that key', async () => {
		const { onclose } = open();
		const elsewhere = vi.fn();
		document.body.addEventListener('keydown', elsewhere);
		await userEvent.keyboard('{Escape}');
		expect(onclose).toHaveBeenCalledOnce();
		expect(elsewhere).not.toHaveBeenCalled();
		document.body.removeEventListener('keydown', elsewhere);
	});

	test('Escape from a field inside the box closes it too', async () => {
		const { onclose } = open({ actions: html('<input aria-label="Name" />') });
		screen.getByRole('textbox', { name: 'Name' }).focus();
		await userEvent.keyboard('{Escape}');
		expect(onclose).toHaveBeenCalledOnce();
	});

	test('Escape goes through the cancel event, which it prevents: the owner closes it by no longer rendering it', () => {
		const { onclose } = open();
		const cancel = new Event('cancel', { cancelable: true });
		screen.getByRole('dialog').dispatchEvent(cancel);
		expect(onclose).toHaveBeenCalledOnce();
		expect(cancel.defaultPrevented).toBe(true);
		expect(screen.getByRole('dialog')).toHaveAttribute('open');
	});

	test('a close the browser makes on its own (Esc without cancel) calls onclose', () => {
		const { onclose } = open();
		screen.getByRole('dialog').dispatchEvent(new Event('close'));
		expect(onclose).toHaveBeenCalledOnce();
	});

	test('going away closes the dialog without calling onclose', async () => {
		const { onclose, unmount } = open();
		const dialog = screen.getByRole('dialog');
		unmount();
		await new Promise((done) => setTimeout(done));
		expect(dialog).not.toHaveAttribute('open');
		expect(onclose).not.toHaveBeenCalled();
	});

	test('other keys do not close it', async () => {
		const { onclose } = open();
		await userEvent.keyboard('a{ArrowDown}{Tab}');
		expect(onclose).not.toHaveBeenCalled();
	});

	test('a click on the backdrop closes it, a click inside the box does not', async () => {
		const { onclose } = open();
		await userEvent.click(screen.getByText('It goes for good.'));
		await userEvent.click(screen.getByRole('heading'));
		expect(onclose).not.toHaveBeenCalled();
		await fireEvent.click(screen.getByRole('dialog'));
		expect(onclose).toHaveBeenCalledOnce();
	});

	test('the focus moves inside on open and goes back to what had it before, once closed', () => {
		const before = document.createElement('button');
		before.textContent = 'Open';
		document.body.append(before);
		before.focus();
		const { unmount } = open();
		expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
		unmount();
		expect(before).toHaveFocus();
	});

	test('the Escape listener goes away with the modal', async () => {
		const { onclose, unmount } = open();
		unmount();
		await userEvent.keyboard('{Escape}');
		expect(onclose).not.toHaveBeenCalled();
	});

	test('does not call onclose by just opening', () => {
		const { onclose } = open();
		expect(onclose).not.toHaveBeenCalled();
	});

	test('the ✕ is a labelled button that Enter and Space press', async () => {
		const { onclose } = open();
		const close = screen.getByRole('button', { name: 'Close' });
		expect(close).toHaveAttribute('type', 'button');
		expect(close).toHaveAttribute('title', 'Close (Esc)');
		close.focus();
		await userEvent.keyboard('{Enter}');
		await userEvent.keyboard(' ');
		expect(onclose).toHaveBeenCalledTimes(2);
	});

	test('a new title renames the dialog', async () => {
		const { rerender } = open();
		await rerender({ title: 'Really delete it?' });
		expect(screen.getByRole('dialog', { name: 'Really delete it?' })).toBeInTheDocument();
	});

	test('the action buttons are reachable with Tab, after the ✕', async () => {
		open({ actions: html('<button type="button">Yes</button>') });
		expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
		await userEvent.tab();
		expect(screen.getByRole('button', { name: 'Yes' })).toHaveFocus();
	});

	test('closing after the earlier focused element left the page does not throw', () => {
		const before = document.body.appendChild(document.createElement('button'));
		before.focus();
		const { unmount } = open();
		before.remove();
		expect(() => {
			unmount();
		}).not.toThrow();
	});

	// only the top dialog of the top layer gets cancel: a Dialog over the UpdateLog closes alone
	test('with a modal over another, Escape closes only the top one', async () => {
		const under = open();
		const over = open();
		await userEvent.keyboard('{Escape}');
		expect(over.onclose).toHaveBeenCalledOnce();
		expect(under.onclose).not.toHaveBeenCalled();
	});

	// that Tab stays inside and the page behind is inert jsdom cannot show: the e2e tests check it in real browsers
});
