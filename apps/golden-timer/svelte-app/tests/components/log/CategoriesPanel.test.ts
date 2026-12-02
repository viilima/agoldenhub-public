import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { CategoriesPanel } from '#lib/components/log/index.js';
import { categories } from '#lib/state/index.js';
import { entry, NOW, reset, saved, seed } from './fixtures.js';

const user = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
const row = (name: string): HTMLElement => {
	const field = screen
		.getAllByRole('textbox', { name: 'Category name' })
		.find((f) => (f as HTMLInputElement).value === name);
	return field?.closest('li') ?? document.body;
};

beforeEach(() => {
	vi.useFakeTimers({ now: NOW });
	reset();
});

afterEach(() => {
	vi.useRealTimers();
});

test('each category with how many timers name it; Custom and Random timer have no Delete', () => {
	seed([entry({ id: 'a', cat: 'break' }), entry({ id: 'b', cat: 'break' })]);
	render(CategoriesPanel);
	expect(screen.getByText('Categories')).toBeInTheDocument();
	expect(row('Break')).toHaveTextContent('2 timers');
	expect(row('Lunch')).toHaveTextContent('0 timers');
	expect(within(row('Custom')).queryByRole('button', { name: 'Delete' })).toBeNull();
	expect(within(row('Random timer')).queryByRole('button', { name: 'Delete' })).toBeNull();
});

test('a new name is added with Enter; a taken one is not', async () => {
	render(CategoriesPanel);
	const field = screen.getByRole('textbox', { name: 'New category name' });
	await user().type(field, 'Focus{Enter}');
	expect(categories.list.at(-1)?.name).toBe('Focus');
	expect(field).toHaveValue('');
	await user().type(field, 'break');
	await user().click(screen.getByRole('button', { name: 'Add' }));
	expect(categories.list.filter((c) => c.name.toLowerCase() === 'break')).toHaveLength(1);
	expect(field).toHaveValue('break');
});

test('a rename is kept when the field is left; an empty one puts the old name back', async () => {
	render(CategoriesPanel);
	const field = within(row('Break')).getByRole('textbox');
	await user().clear(field);
	await user().type(field, 'Pause');
	await user().tab();
	expect(categories.byId('break').name).toBe('Pause');
	expect((saved('ff.tcats') as { name: string }[])[2]?.name).toBe('Pause');
	await user().clear(field);
	await user().tab();
	expect(field).toHaveValue('Pause');
});

test('a tap on the colour moves to the next one', async () => {
	render(CategoriesPanel);
	await user().click(screen.getByRole('button', { name: 'Change colour of Break' }));
	expect(categories.byId('break').color).toBe(3);
});

test('Delete needs a second tap', async () => {
	render(CategoriesPanel);
	await user().click(within(row('Reading')).getByRole('button', { name: 'Delete' }));
	expect(categories.list.some((c) => c.id === 'reading')).toBe(true);
	await user().click(screen.getByRole('button', { name: 'Tap again' }));
	expect(categories.list.some((c) => c.id === 'reading')).toBe(false);
});
