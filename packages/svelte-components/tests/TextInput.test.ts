import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import TextInput from '../src/TextInput.svelte';

describe('TextInput', () => {
	test('shows its value and passes other attributes on to the input', () => {
		render(TextInput, {
			props: { value: 'abc', placeholder: 'Search', class: 'q', type: 'search' }
		});
		const field = screen.getByPlaceholderText('Search');
		expect(field).toHaveValue('abc');
		expect(field).toHaveClass('q');
		expect(field).toHaveAttribute('type', 'search');
	});

	test('calls onchange after the user types and leaves the field', async () => {
		const onchange = vi.fn();
		render(TextInput, { props: { placeholder: 'Key', onchange } });
		const user = userEvent.setup();
		await user.type(screen.getByPlaceholderText('Key'), 'x{Tab}');
		expect(onchange).toHaveBeenCalledOnce();
	});
});
