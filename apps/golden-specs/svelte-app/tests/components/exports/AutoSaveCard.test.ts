import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import AutoSaveCard from '#lib/components/exports/AutoSaveCard.svelte';

const label = 'Save a report by itself when something changed';

beforeEach(() => {
	localStorage.clear();
});

test('off at first', () => {
	render(AutoSaveCard);
	expect(screen.getByRole('checkbox', { name: label })).not.toBeChecked();
});

test('shows the saved choice and saves a new one under the released key', async () => {
	localStorage.setItem('agoldenspecs:autoSave', 'true');
	render(AutoSaveCard);
	const box = screen.getByRole('checkbox', { name: label });
	expect(box).toBeChecked();
	await userEvent.click(box);
	expect(localStorage.getItem('agoldenspecs:autoSave')).toBe('false');
});
