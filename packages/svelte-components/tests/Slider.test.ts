import { fireEvent, render, screen } from '@testing-library/svelte';
import { expect, test, vi } from 'vitest';
import Slider from '../src/Slider.svelte';

const base = { label: 'Bass', value: 3, min: -18, max: 18, step: 0.5, text: '+3 dB' };

test('a labelled range showing its value as text', () => {
	render(Slider, { ...base, oninput: vi.fn() });
	const range = screen.getByRole('slider', { name: 'Bass' });
	expect(range).toHaveValue('3');
	expect(range).toHaveAttribute('min', '-18');
	expect(range).toHaveAttribute('step', '0.5');
	expect(screen.getByText('+3 dB')).toBeInTheDocument();
});

test('moving it reports the new value as a number', async () => {
	const oninput = vi.fn();
	render(Slider, { ...base, oninput });
	await fireEvent.input(screen.getByRole('slider'), { target: { value: '-4.5' } });
	expect(oninput).toHaveBeenCalledWith(-4.5);
});

test('the hint is the row’s tooltip; tone and other attributes reach the row', () => {
	const { container } = render(Slider, {
		...base,
		hint: 'Boost at 120 Hz',
		tone: 'locked',
		'data-key': 'bass',
		oninput: vi.fn()
	});
	const row = container.querySelector('[data-key="bass"]');
	expect(row).toHaveAttribute('title', 'Boost at 120 Hz');
	expect(row).toHaveClass('slider', 'locked');
});

test('a mark draws the limit line only when given', async () => {
	const { container, rerender } = render(Slider, { ...base, oninput: vi.fn() });
	expect(container.querySelector('.mark')).toBeNull();
	await rerender({ ...base, oninput: vi.fn(), mark: { at: 0.25, beyond: 'max', solid: true } });
	expect(container.querySelector('.mark')).toHaveClass('max', 'solid');
});

test('disabled turns the range off', () => {
	render(Slider, { ...base, disabled: true, oninput: vi.fn() });
	expect(screen.getByRole('slider')).toBeDisabled();
});

test('when the owner keeps its value, the thumb goes back to it', async () => {
	render(Slider, { ...base, oninput: vi.fn() });
	const range = screen.getByRole('slider');
	await fireEvent.input(range, { target: { value: '12' } });
	expect(range).toHaveValue('3');
});
