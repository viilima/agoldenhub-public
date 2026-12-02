import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import Tabs from '#lib/components/Tabs.svelte';
import { tabs } from '#lib/state/index.js';

beforeEach(() => {
	vi.stubGlobal('scrollTo', vi.fn());
	tabs.show('apps');
});

test('two tab buttons, Apps chosen at first', () => {
	render(Tabs);
	expect(screen.getAllByRole('button').map((button) => button.textContent.trim())).toEqual([
		'Apps',
		'Settings'
	]);
	expect(screen.getByRole('button', { name: 'Apps' })).toHaveAttribute('aria-pressed', 'true');
	expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-pressed', 'false');
});

test('a click switches the tab, and the highlight follows', async () => {
	render(Tabs);
	await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
	expect(tabs.current).toBe('set');
	expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute('aria-pressed', 'true');
	expect(screen.getByRole('button', { name: 'Apps' })).toHaveAttribute('aria-pressed', 'false');
	await userEvent.click(screen.getByRole('button', { name: 'Apps' }));
	expect(tabs.current).toBe('apps');
});

test('follows a switch made elsewhere (the Back key)', async () => {
	render(Tabs);
	tabs.show('set');
	await vi.waitFor(() => {
		expect(screen.getByRole('button', { name: 'Settings' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
	});
});
