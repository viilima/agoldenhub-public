import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import SegmentedControl from '../src/SegmentedControl.svelte';

const OPTIONS = [
	{ value: 'dark', label: 'Dark' },
	{ value: 'light', label: 'Light' },
	{ value: 'amoled', label: 'AMOLED' }
] as const;
type Theme = (typeof OPTIONS)[number]['value'];

const show = (over: { value?: Theme; variant?: 'view' | 'theme' } = {}) => {
	const onselect = vi.fn<(value: Theme) => void>();
	const result = render(SegmentedControl<Theme>, {
		props: { options: OPTIONS, value: 'light', onselect, label: 'Theme', ...over }
	});
	return { onselect, ...result };
};

describe('SegmentedControl', () => {
	test('a labelled group with one button per option, in order', () => {
		show();
		const group = screen.getByRole('group', { name: 'Theme' });
		expect(group).not.toHaveAttribute('id');
		expect(screen.getAllByRole('button').map((button) => button.textContent.trim())).toEqual([
			'Dark',
			'Light',
			'AMOLED'
		]);
	});

	test('only the chosen one is pressed', () => {
		show();
		expect(screen.getByRole('button', { name: 'Light', pressed: true })).toHaveClass('on');
		for (const name of ['Dark', 'AMOLED']) {
			const button = screen.getByRole('button', { name, pressed: false });
			expect(button).not.toHaveClass('on');
		}
	});

	test('a click asks for that value; the control does not change by itself', async () => {
		const { onselect } = show();
		await userEvent.click(screen.getByRole('button', { name: 'AMOLED' }));
		expect(onselect).toHaveBeenCalledExactlyOnceWith('amoled');
		expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true');
	});

	test('follows a new value from the caller', async () => {
		const { rerender } = show();
		await rerender({ value: 'dark' });
		expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'false');
	});

	test('the buttons carry no data attributes: the label and aria-pressed say it all', () => {
		show();
		const button = screen.getByRole('button', { name: 'Dark' });
		expect(Object.keys(button.dataset)).toEqual([]);
	});

	test('the variant picks the look', () => {
		const { unmount } = show();
		expect(screen.getByRole('group')).toHaveClass('view');
		unmount();
		show({ variant: 'theme' });
		const group = screen.getByRole('group');
		expect(group).toHaveClass('theme');
		expect(group).not.toHaveClass('view');
	});

	test('keyboard: Tab reaches the buttons and Space chooses', async () => {
		const { onselect } = show();
		await userEvent.tab();
		await userEvent.tab();
		expect(screen.getByRole('button', { name: 'Light' })).toHaveFocus();
		await userEvent.keyboard(' ');
		expect(onselect).toHaveBeenCalledWith('light');
	});

	test('no options: an empty group', () => {
		render(SegmentedControl<string>, {
			props: { options: [], value: '', onselect: () => {}, label: 'Apps list' }
		});
		const group = screen.getByRole('group', { name: 'Apps list' });
		expect(group.querySelectorAll('button')).toHaveLength(0);
		expect(group.textContent).toBe('');
	});

	test('none chosen: no button is pressed', () => {
		render(SegmentedControl<Theme>, {
			props: { options: OPTIONS, value: null, onselect: vi.fn(), label: 'View' }
		});
		for (const button of screen.getAllByRole('button'))
			expect(button).toHaveAttribute('aria-pressed', 'false');
	});

	test('an option can be off, with a reason as its tooltip', async () => {
		const onselect = vi.fn();
		render(SegmentedControl<'a' | 'b'>, {
			props: {
				options: [
					{ value: 'a', label: 'A' },
					{ value: 'b', label: 'B', disabled: true, title: 'Not now' }
				],
				value: 'a',
				onselect,
				label: 'Pick'
			}
		});
		const b = screen.getByRole('button', { name: 'B' });
		expect(b).toBeDisabled();
		expect(b).toHaveAttribute('title', 'Not now');
		await userEvent.click(b);
		expect(onselect).not.toHaveBeenCalled();
	});

	test('wide, tone and other attributes reach the group', () => {
		const oncontextmenu = vi.fn();
		render(SegmentedControl<Theme>, {
			props: {
				options: OPTIONS,
				value: null,
				onselect: vi.fn(),
				label: 'Pick',
				variant: 'wide',
				tone: 'locked',
				oncontextmenu
			}
		});
		const group = screen.getByRole('group', { name: 'Pick' });
		expect(group).toHaveClass('wide', 'locked');
		group.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
		expect(oncontextmenu).toHaveBeenCalled();
	});

	test('every option is a type="button" button (never submits a form)', () => {
		show();
		for (const button of screen.getAllByRole('button'))
			expect(button).toHaveAttribute('type', 'button');
	});

	test('keyboard: every option is its own Tab stop, Enter chooses', async () => {
		const { onselect } = show();
		for (const name of ['Dark', 'Light', 'AMOLED']) {
			await userEvent.tab();
			expect(screen.getByRole('button', { name })).toHaveFocus();
		}
		await userEvent.keyboard('{Enter}');
		expect(onselect).toHaveBeenCalledExactlyOnceWith('amoled');
	});

	test('a value matching no option leaves every button unpressed', () => {
		render(SegmentedControl<string>, {
			props: { options: OPTIONS, value: 'sepia', onselect: () => {}, label: 'Theme' }
		});
		expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0);
	});

	test('follows new options from the caller', async () => {
		const { rerender } = show();
		await rerender({
			options: [
				{ value: 'light', label: 'Bright' },
				{ value: 'dark', label: 'Dim' }
			]
		});
		expect(screen.getAllByRole('button').map((button) => button.textContent.trim())).toEqual([
			'Bright',
			'Dim'
		]);
		expect(screen.getByRole('button', { name: 'Bright', pressed: true })).toBeInTheDocument();
	});
});
