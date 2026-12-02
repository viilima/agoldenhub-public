import { fireEvent, render, screen } from '@testing-library/svelte';
import { beforeEach, expect, test } from 'vitest';
import HistorySettings from '#lib/components/history/HistorySettings.svelte';
import { history } from '#lib/components/history/history.svelte.js';
import { options } from '#lib/components/options/index.js';

const KEEP = 'Keep a history of my searches';
const entry = { at: 1, thumb: '', w: 1, h: 1, n: 0, best: null };

beforeEach(() => {
	localStorage.clear();
	options.load();
	history.load();
});

test('off at first; turning it on keeps searches from now on', async () => {
	render(HistorySettings);
	const sw = screen.getByRole('checkbox', { name: KEEP });
	expect(sw).not.toBeChecked();
	await fireEvent.click(sw);
	expect(options.current.hist).toBe(true);
});

test('turning it off with searches kept asks; Delete them empties the history', async () => {
	options.set('hist', true);
	history.add(entry);
	render(HistorySettings);
	await fireEvent.click(screen.getByRole('checkbox', { name: KEEP }));
	expect(await screen.findByText(/Delete the 1 picture already kept/)).toBeInTheDocument();
	await fireEvent.click(screen.getByRole('button', { name: 'Delete them' }));
	await screen.findByRole('checkbox', { name: KEEP });
	expect(history.list).toEqual([]);
});
