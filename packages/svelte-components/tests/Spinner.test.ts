import { render } from '@testing-library/svelte';
import { expect, test } from 'vitest';
import Spinner from '../src/Spinner.svelte';

test('Spinner is one empty, decorative ring', () => {
	const { container } = render(Spinner);
	const ring = container.querySelector('i.spin');
	expect(ring).toBeInTheDocument();
	expect(ring).toBeEmptyDOMElement();
	expect(container.children).toHaveLength(1);
	expect(ring).not.toHaveAttribute('role');
});

test('Spinner is small unless asked; large and done become classes', () => {
	const small = render(Spinner).container.querySelector('i.spin');
	expect(small).toHaveClass('small');
	expect(small).not.toHaveClass('done');
	const large = render(Spinner, { props: { size: 'large', done: true } }).container.querySelector(
		'i.spin'
	);
	expect(large).toHaveClass('large', 'done');
});

test('done follows the caller, so the ring stops when the check ends', async () => {
	const { container, rerender } = render(Spinner, { props: { size: 'large' } });
	const ring = container.querySelector('i.spin');
	expect(ring).not.toHaveClass('done');
	await rerender({ done: true });
	expect(ring).toHaveClass('done');
});
