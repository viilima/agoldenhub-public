import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Tabs from '../src/Tabs.svelte';

const tabs = [
	{ value: 'a', label: 'Alpha' },
	{ value: 'b', label: 'Beta' }
] as const;

describe('Tabs', () => {
	test('one button per tab, the chosen one marked', () => {
		render(Tabs, { props: { tabs, value: 'a', onselect: vi.fn(), label: 'Screens' } });
		expect(screen.getByRole('group', { name: 'Screens' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Alpha' })).toHaveClass('on');
		expect(screen.getByRole('button', { name: 'Alpha' })).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByRole('button', { name: 'Beta' })).not.toHaveClass('on');
	});

	test('a click calls onselect; the mark follows value', async () => {
		const onselect = vi.fn();
		const { rerender } = render(Tabs, { props: { tabs, value: 'a', onselect } });
		await userEvent.click(screen.getByRole('button', { name: 'Beta' }));
		expect(onselect).toHaveBeenCalledWith('b');
		await rerender({ value: 'b' });
		expect(screen.getByRole('button', { name: 'Beta' })).toHaveClass('on');
		expect(screen.getByRole('button', { name: 'Alpha' })).not.toHaveClass('on');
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
