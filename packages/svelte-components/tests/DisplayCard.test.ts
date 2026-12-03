import { textSize, theme } from '@agoldenhub/page';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import DisplayCard from '../src/DisplayCard.svelte';
import { text } from './snippets.js';

beforeEach(() => {
	localStorage.clear();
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

test('the app’s own rows come first', () => {
	const { container } = render(DisplayCard, { props: { children: text('Apps list row') } });
	expect(container.querySelector('.card .sec + span')).toHaveTextContent('Apps list row');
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

test('French words when asked, the same keys as English', async () => {
	const { displayTexts } = await import('../src/display-texts.js');
	render(DisplayCard, { props: { texts: displayTexts(true) } });
	expect(screen.getByText('Taille du texte')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Sombre' })).toBeInTheDocument();
	expect(Object.keys(displayTexts(true))).toEqual(Object.keys(displayTexts(false)));
});
