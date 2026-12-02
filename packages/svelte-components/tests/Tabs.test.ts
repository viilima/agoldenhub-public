import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Tabs from '../src/Tabs.svelte';

const TABS = [
	{ value: 'apps', label: 'Apps' },
	{ value: 'settings', label: 'Settings' },
	{ value: 'about', label: 'About' }
] as const;
type Tab = (typeof TABS)[number]['value'];

const show = (over: { value?: Tab; label?: string } = {}) => {
	const onselect = vi.fn<(value: Tab) => void>();
	const result = render(Tabs<Tab>, {
		props: { tabs: TABS, value: 'apps', onselect, label: 'Screens', ...over }
	});
	return { onselect, ...result };
};

describe('Tabs', () => {
	test('a labelled group with one type="button" button per tab, in order', () => {
		show();
		const group = screen.getByRole('group', { name: 'Screens' });
		const buttons = screen.getAllByRole('button');
		expect(buttons.map((button) => button.textContent.trim())).toEqual([
			'Apps',
			'Settings',
			'About'
		]);
		for (const button of buttons) {
			expect(group).toContainElement(button);
			expect(button).toHaveAttribute('type', 'button');
		}
	});

	test('without a label the group has no aria-label at all', () => {
		render(Tabs<Tab>, { props: { tabs: TABS, value: 'apps', onselect: vi.fn() } });
		expect(screen.getByRole('group')).not.toHaveAttribute('aria-label');
	});

	test('only the chosen tab is pressed and marked', () => {
		show({ value: 'settings' });
		expect(screen.getByRole('button', { name: 'Settings', pressed: true })).toHaveClass('on');
		for (const name of ['Apps', 'About']) {
			expect(screen.getByRole('button', { name, pressed: false })).not.toHaveClass('on');
		}
	});

	test('a click asks for that tab; the mark waits for the caller', async () => {
		const { onselect, rerender } = show();
		await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
		expect(onselect).toHaveBeenCalledExactlyOnceWith('settings');
		expect(screen.getByRole('button', { name: 'Apps' })).toHaveAttribute('aria-pressed', 'true');
		await rerender({ value: 'settings' });
		expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(screen.getByRole('button', { name: 'Apps' })).toHaveAttribute('aria-pressed', 'false');
	});

	test('keyboard: Tab reaches each tab, Enter and Space choose', async () => {
		const { onselect } = show();
		await userEvent.tab();
		await userEvent.tab();
		expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus();
		await userEvent.keyboard('{Enter}');
		await userEvent.tab();
		expect(screen.getByRole('button', { name: 'About' })).toHaveFocus();
		await userEvent.keyboard(' ');
		expect(onselect.mock.calls).toEqual([['settings'], ['about']]);
	});

	test('follows new tabs from the caller', async () => {
		const { rerender } = show();
		await rerender({ tabs: [{ value: 'about', label: 'Info' }] });
		expect(screen.getAllByRole('button').map((button) => button.textContent.trim())).toEqual([
			'Info'
		]);
		expect(screen.getByRole('button', { name: 'Info' })).toHaveAttribute('aria-pressed', 'false');
	});

	test('no tabs: an empty group', () => {
		render(Tabs<string>, { props: { tabs: [], value: '', onselect: vi.fn(), label: 'Screens' } });
		const group = screen.getByRole('group', { name: 'Screens' });
		expect(screen.queryAllByRole('button')).toHaveLength(0);
		expect(group.textContent).toBe('');
	});
});

test('a tab may carry a badge, which flashes while alert is on; without one there is none', () => {
	const { container } = render(Tabs, {
		props: {
			tabs: [
				{ value: 'a', label: 'A', badge: '2' },
				{ value: 'b', label: 'B', badge: '!', alert: true },
				{ value: 'c', label: 'C' }
			],
			value: 'a',
			onselect: () => undefined
		}
	});
	const badges = [...container.querySelectorAll('.badge')];
	expect(badges.map((b) => b.textContent)).toEqual(['2', '!']);
	expect(badges.map((b) => b.classList.contains('alert'))).toEqual([false, true]);
	expect(screen.getByRole('button', { name: 'A' })).toBeInTheDocument();
});
