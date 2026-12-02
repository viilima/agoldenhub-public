import { emptyHubInfo } from '#lib/contract/index.js';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import DisplayCard from '#lib/components/DisplayCard.svelte';
import { hub, textSize, theme } from '#lib/state/index.js';

beforeEach(() => {
	localStorage.clear();
	hub.hasList = false;
	hub.setView('cards');
	theme.set('dark');
	textSize.reset();
});

test('the heading shows unless the start setup puts its own', () => {
	const { container, unmount } = render(DisplayCard);
	expect(container.querySelector('.card .sec')).toHaveTextContent('Display');
	unmount();
	const bare = render(DisplayCard, { props: { heading: false } });
	expect(bare.container.querySelector('.card .sec')).toBeNull();
});

test('the view switch has no buttons until the app list is there', () => {
	render(DisplayCard);
	expect(within(screen.getByRole('group', { name: 'Apps list' })).queryAllByRole('button')).toEqual(
		[]
	);
});

test('the view switch shows the views and switches the list', async () => {
	hub.receive({ ...emptyHubInfo(), platform: 'windows' });
	render(DisplayCard);
	const views = screen.getByRole('group', { name: 'Apps list' });
	expect(within(views).getByRole('button', { name: 'Cards' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	const tiles = within(views).getByRole('button', { name: 'Tiles' });
	await userEvent.click(tiles);
	expect(hub.view).toBe('tiles');
	expect(localStorage.getItem('hub.view')).toBe('tiles');
	expect(tiles).toHaveAttribute('aria-pressed', 'true');
});

test('the theme picker shows the current theme and sets a new one', async () => {
	render(DisplayCard);
	const themes = screen.getByRole('group', { name: 'Theme' });
	expect(themes).toHaveClass('theme');
	expect(within(themes).getByRole('button', { name: 'Dark' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await userEvent.click(within(themes).getByRole('button', { name: 'AMOLED' }));
	expect(theme.current).toBe('amoled');
	expect(document.documentElement.getAttribute('data-agtheme')).toBe('amoled');
	expect(within(themes).getByRole('button', { name: 'AMOLED' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
});

test('A− / A+ change the text size; the percentage goes back to 100%', async () => {
	const { container } = render(DisplayCard);
	const percent = container.querySelector('.text-size .percent');
	expect(percent).toHaveTextContent('100%');
	await userEvent.click(screen.getByRole('button', { name: 'Bigger text' }));
	await userEvent.click(screen.getByRole('button', { name: 'Bigger text' }));
	expect(percent).toHaveTextContent('125%');
	await userEvent.click(screen.getByRole('button', { name: 'Smaller text' }));
	expect(percent).toHaveTextContent('110%');
	if (percent) await userEvent.click(percent);
	expect(textSize.zoom).toBe(1);
	expect(percent).toHaveTextContent('100%');
});
