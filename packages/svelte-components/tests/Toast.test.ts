import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Toast from '../src/Toast.svelte';

describe('Toast', () => {
	test('shows the message only while shown', async () => {
		const { rerender } = render(Toast, { props: { message: 'Saved', shown: false } });
		const box = screen.getByRole('status');
		expect(box).toHaveTextContent('Saved');
		expect(box).not.toHaveClass('show');
		await rerender({ shown: true });
		expect(box).toHaveClass('show');
	});

	test('no ✕ without onclose', () => {
		render(Toast, { props: { message: 'Saved', shown: true } });
		expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
		expect(screen.getByRole('status')).not.toHaveClass('closable');
	});

	test('with onclose: closable, and the ✕ calls it', async () => {
		const onclose = vi.fn();
		render(Toast, { props: { message: 'Open', shown: true, onclose } });
		expect(screen.getByRole('status')).toHaveClass('closable');
		await userEvent.click(screen.getByRole('button', { name: 'Close' }));
		expect(onclose).toHaveBeenCalledOnce();
	});

	test('other attributes reach the box', () => {
		render(Toast, { props: { message: 'x', shown: true, id: 'toast' } });
		expect(screen.getByRole('status')).toHaveAttribute('id', 'toast');
	});

	test('the status region is there while hidden, so a later message is announced', () => {
		render(Toast, { props: { message: '', shown: false } });
		expect(screen.getByRole('status')).toBeInTheDocument();
	});

	test('a new message replaces the old one', async () => {
		const { rerender } = render(Toast, { props: { message: 'Saved', shown: true } });
		await rerender({ message: 'Deleted' });
		expect(screen.getByRole('status')).toHaveTextContent('Deleted');
		expect(screen.getByRole('status')).not.toHaveTextContent('Saved');
	});

	test('a click on the message itself does not close it', async () => {
		const onclose = vi.fn();
		render(Toast, { props: { message: 'Open', shown: true, onclose } });
		await userEvent.click(screen.getByText('Open'));
		expect(onclose).not.toHaveBeenCalled();
	});

	test('the ✕ is a type="button" button that the keyboard can press', async () => {
		const onclose = vi.fn();
		render(Toast, { props: { message: 'Open', shown: true, onclose } });
		await userEvent.tab();
		const close = screen.getByRole('button', { name: 'Close' });
		expect(close).toHaveFocus();
		expect(close).toHaveAttribute('type', 'button');
		await userEvent.keyboard('{Enter}');
		expect(onclose).toHaveBeenCalledOnce();
	});

	test('dropping onclose takes the ✕ away and keeps the message', async () => {
		const { rerender } = render(Toast, {
			props: { message: 'Open', shown: true, onclose: vi.fn() }
		});
		await rerender({ onclose: undefined });
		expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
		expect(screen.getByRole('status')).toHaveTextContent('Open');
	});

	// While hidden (opacity 0) a closable toast keeps its ✕ in the page and, being .closable, takes clicks
	// (pointer-events: auto): an invisible button a keyboard user can Tab to (src/Toast.svelte:14-21 and its CSS).
	test.fails('a hidden toast offers no ✕', () => {
		render(Toast, { props: { message: 'Open', shown: false, onclose: vi.fn() } });
		expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
	});
});
