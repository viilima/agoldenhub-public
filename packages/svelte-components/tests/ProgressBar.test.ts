import { render } from '@testing-library/svelte';
import { expect, test } from 'vitest';
import ProgressBar from '../src/ProgressBar.svelte';

test('ProgressBar fills to its width', () => {
	const { container } = render(ProgressBar, { props: { width: '40%' } });
	const bar = container.querySelector('.bar');
	expect(bar).toHaveClass('small');
	expect(bar?.querySelector('i')).toHaveStyle({ width: '40%' });
});

test('size large becomes a class', () => {
	const { container } = render(ProgressBar, { props: { width: '0%', size: 'large' } });
	expect(container.querySelector('.bar')).toHaveClass('large');
});

test('follows a new width and size from the caller', async () => {
	const { container, rerender } = render(ProgressBar, { props: { width: '10%' } });
	await rerender({ width: '75%', size: 'large' });
	const bar = container.querySelector('.bar');
	expect(bar).toHaveClass('large');
	expect(bar).not.toHaveClass('small');
	expect(bar?.querySelector('i')).toHaveStyle({ width: '75%' });
});

test('takes any CSS length, not only percentages', () => {
	const { container } = render(ProgressBar, { props: { width: '120px' } });
	expect(container.querySelector('.bar i')).toHaveStyle({ width: '120px' });
});
