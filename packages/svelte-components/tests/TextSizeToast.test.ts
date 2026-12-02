import { render } from '@testing-library/svelte';
import { expect, test } from 'vitest';
import TextSizeToast from '../src/TextSizeToast.svelte';

const pill = (container: HTMLElement): HTMLElement | null =>
	container.querySelector('.text-size-toast');

test('nothing before the first change', () => {
	const { container } = render(TextSizeToast, { props: { visible: null, percent: '100%' } });
	expect(pill(container)).toBeNull();
});

test('shows the size while visible, fades out after', async () => {
	const { container, rerender } = render(TextSizeToast, {
		props: { visible: true, percent: '110%' }
	});
	expect(pill(container)).toHaveTextContent('Text size 110%');
	expect(pill(container)).toHaveStyle({ opacity: '1' });
	await rerender({ visible: false });
	expect(pill(container)).toHaveStyle({ opacity: '0' });
});

test('its own words', () => {
	const { container } = render(TextSizeToast, {
		props: { visible: true, percent: '90%', label: 'Taille du texte' }
	});
	expect(pill(container)).toHaveTextContent('Taille du texte 90%');
});
