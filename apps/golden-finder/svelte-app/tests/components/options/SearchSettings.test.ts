import { fireEvent, render, screen } from '@testing-library/svelte';
import { beforeEach, expect, test } from 'vitest';
import SearchSettings from '#lib/components/options/SearchSettings.svelte';
import { options } from '#lib/components/options/index.js';

beforeEach(() => {
	localStorage.clear();
	options.load();
});

test('every engine and every switch is off at first', () => {
	render(SearchSettings);
	for (const box of screen.getAllByRole('checkbox')) expect(box).not.toBeChecked();
});

test('switching an engine on saves it', async () => {
	render(SearchSettings);
	await fireEvent.click(screen.getByRole('checkbox', { name: 'TinEye' }));
	expect(options.engines).toEqual(['tineye']);
});

test('How far to look says what each depth checks', async () => {
	render(SearchSettings);
	expect(
		screen.getByText('Checks up to 240 pictures and opens up to 30 pages. Deeper takes longer.')
	).toBeInTheDocument();
	await fireEvent.click(screen.getByRole('button', { name: 'Deep' }));
	expect(options.current.depth).toBe('deep');
	expect(screen.getByText(/Checks up to 700 pictures/)).toBeInTheDocument();
});
