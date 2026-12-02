import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import HistoryTab from '#lib/components/history/HistoryTab.svelte';
import { history } from '#lib/components/history/history.svelte.js';
import { options } from '#lib/components/options/index.js';
import { tabs } from '#lib/state/index.js';

const entry = {
	at: Date.UTC(2026, 0, 2),
	thumb: '',
	w: 400,
	h: 300,
	n: 3,
	best: { url: 'https://i.example.com/a.jpg', w: 1600, h: 1200, host: 'example.com', page: '' }
};

beforeEach(() => {
	localStorage.clear();
	options.load();
	history.load();
	vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
	delete window.HUBW;
	vi.unstubAllGlobals();
});

test('off: says nothing is kept, and Open Settings goes there', async () => {
	render(HistoryTab);
	expect(screen.getByText(/History is off/)).toBeInTheDocument();
	await fireEvent.click(screen.getByRole('button', { name: 'Open Settings' }));
	expect(tabs.current).toBe('set');
});

test('on and empty: says what will show here', () => {
	options.set('hist', true);
	render(HistoryTab);
	expect(screen.getByText(/The pictures you looked up show here/)).toBeInTheDocument();
});

test('a search kept shows its size, the biggest copy, and Open asks the desktop app', async () => {
	options.set('hist', true);
	history.add(entry);
	const call = vi.fn(() => Promise.resolve({}));
	window.HUBW = { call };
	render(HistoryTab);
	expect(screen.getByText(/400 × 300 → 1600 × 1200/)).toBeInTheDocument();
	await fireEvent.click(screen.getByRole('button', { name: 'Open' }));
	expect(call).toHaveBeenCalledWith('openUrl', { url: 'https://i.example.com/a.jpg' });
});

test('✕ takes one off; Clear history empties it', async () => {
	options.set('hist', true);
	history.add(entry);
	history.add({ ...entry, at: entry.at + 1 });
	render(HistoryTab);
	await fireEvent.click(
		screen.getAllByRole('button', { name: 'Take it off the history' })[0] as HTMLElement
	);
	expect(history.list).toHaveLength(1);
	await fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
	expect(history.list).toEqual([]);
});
