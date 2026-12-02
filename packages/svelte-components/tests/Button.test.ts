import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Button from '../src/Button.svelte';
import { text } from './snippets.js';

describe('Button', () => {
	test('is a type="button" button showing its children', () => {
		render(Button, { props: { children: text('Save') } });
		const button = screen.getByRole('button', { name: 'Save' });
		expect(button).toHaveAttribute('type', 'button');
	});

	test('the plain variant adds no class', () => {
		render(Button, { props: { children: text('Plain') } });
		expect(screen.getByRole('button').classList).not.toContain('plain');
	});

	test.each(['gold', 'ghost', 'link', 'danger', 'stop', 'mini'] as const)(
		'variant %s becomes a class, next to the caller’s own',
		(variant) => {
			render(Button, { props: { variant, class: 'extra', children: text('Go') } });
			const button = screen.getByRole('button');
			expect(button).toHaveClass(variant, 'extra');
		}
	);

	test('size large becomes a class', () => {
		render(Button, { props: { size: 'large', children: text('Go') } });
		expect(screen.getByRole('button')).toHaveClass('large');
	});

	test('size small becomes a class', () => {
		render(Button, { props: { size: 'small', children: text('Go') } });
		expect(screen.getByRole('button')).toHaveClass('small');
	});

	test('passes other attributes on to the element', () => {
		render(Button, {
			props: { id: 'go', title: 'Go now', 'aria-label': 'Go', children: text('→') }
		});
		const button = screen.getByRole('button', { name: 'Go' });
		expect(button).toHaveAttribute('id', 'go');
		expect(button).toHaveAttribute('title', 'Go now');
	});

	test('a click calls onclick', async () => {
		const onclick = vi.fn();
		render(Button, { props: { onclick, children: text('Go') } });
		await userEvent.click(screen.getByRole('button'));
		expect(onclick).toHaveBeenCalledOnce();
	});

	test('a disabled button is disabled and ignores clicks', async () => {
		const onclick = vi.fn();
		render(Button, { props: { onclick, disabled: true, children: text('Go') } });
		const button = screen.getByRole('button');
		expect(button).toBeDisabled();
		await userEvent.click(button);
		expect(onclick).not.toHaveBeenCalled();
	});

	test('can be pressed from the keyboard', async () => {
		const onclick = vi.fn();
		render(Button, { props: { onclick, children: text('Go') } });
		await userEvent.tab();
		expect(screen.getByRole('button')).toHaveFocus();
		await userEvent.keyboard('{Enter}');
		await userEvent.keyboard(' ');
		expect(onclick).toHaveBeenCalledTimes(2);
	});

	test('a disabled button is skipped by Tab', async () => {
		render(Button, { props: { disabled: true, children: text('Go') } });
		await userEvent.tab();
		expect(screen.getByRole('button')).not.toHaveFocus();
	});

	test('inside a form it never submits it', async () => {
		const form = document.body.appendChild(document.createElement('form'));
		const onsubmit = vi.fn((event: Event) => {
			event.preventDefault();
		});
		form.addEventListener('submit', onsubmit);
		render(Button, { target: form, props: { children: text('Go') } });
		await userEvent.click(screen.getByRole('button'));
		expect(onsubmit).not.toHaveBeenCalled();
		form.remove();
	});

	// components.md says "Always type=\"button\"", but `{...rest}` is spread after type="button", so a caller's
	// `type` wins (src/Button.svelte:15). Either the doc or the spread order is wrong.
	test.fails('stays type="button" even when the caller passes another type', () => {
		render(Button, { props: { type: 'submit', children: text('Go') } });
		expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
	});

	test('data-* and aria-* attributes reach the element', () => {
		render(Button, {
			props: { 'data-key': 'timer', 'aria-describedby': 'hint', children: text('Go') }
		});
		const button = screen.getByRole('button');
		expect(button).toHaveAttribute('data-key', 'timer');
		expect(button).toHaveAttribute('aria-describedby', 'hint');
	});
});
