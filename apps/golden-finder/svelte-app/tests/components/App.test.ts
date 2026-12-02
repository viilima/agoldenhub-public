import { render, screen } from '@testing-library/svelte';
import { expect, test } from 'vitest';
import App from '#lib/components/App.svelte';

test('the screen shows the product name', () => {
	render(App);
	expect(screen.getByRole('heading', { name: 'aGoldenFinder' })).toBeInTheDocument();
});
