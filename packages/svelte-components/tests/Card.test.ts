import { render, screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import Card from '../src/Card.svelte';
import { text } from './snippets.js';

describe('Card', () => {
	test('a card with its children, and no heading unless given', () => {
		const { container } = render(Card, { props: { children: text('Body') } });
		const card = container.querySelector('.card');
		expect(card).toContainElement(screen.getByText('Body'));
		expect(container.querySelector('.sec')).toBeNull();
		expect(card).not.toHaveClass('upd');
	});

	test('the heading comes first', () => {
		const { container } = render(Card, { props: { heading: 'Display', children: text('Body') } });
		const card = container.querySelector('.card');
		expect(card?.firstElementChild).toHaveTextContent('Display');
		expect(card?.firstElementChild).toHaveClass('sec');
	});

	test('an empty heading shows none', () => {
		const { container } = render(Card, { props: { heading: '' } });
		expect(container.querySelector('.sec')).toBeNull();
	});

	test('highlighted adds the update look; class and other attributes pass through', () => {
		const { container } = render(Card, {
			props: { highlighted: true, class: 'mine', id: 'display', style: 'margin-top: 10px' }
		});
		const card = container.querySelector('#display');
		expect(card).toHaveClass('card', 'upd', 'mine');
		expect(card).toHaveStyle({ marginTop: '10px' });
	});

	test('renders without children', () => {
		const { container } = render(Card, { props: { heading: 'Only a heading' } });
		expect(container.querySelector('.card')?.textContent.trim()).toBe('Only a heading');
	});
});
