import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import App from '#lib/components/App.svelte';
import { tabs } from '#lib/state/index.js';

beforeEach(() => {
	localStorage.clear();
	tabs.show('flip');
});

test('the screen shows the product name', () => {
	render(App);
	expect(screen.getByRole('heading', { name: 'aGoldenTimer' })).toBeInTheDocument();
});

test('the three pages of the earlier app, one showing at a time, the choice remembered', async () => {
	render(App);
	expect(screen.getByRole('region', { name: 'Coin, dice & random timer' })).toBeVisible();
	expect(screen.queryByRole('region', { name: 'Settings' })).toBeNull();
	await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
	expect(screen.getByRole('region', { name: 'Settings' })).toBeVisible();
	expect(localStorage.getItem('ff.tab')).toBe('"set"');
});
