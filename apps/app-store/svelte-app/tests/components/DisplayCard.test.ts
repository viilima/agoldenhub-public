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

test('under the view switch: the shared Text size and Theme rows (tested in @agoldenhub/page-parts)', () => {
	render(DisplayCard);
	expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Bigger text' })).toBeInTheDocument();
});
