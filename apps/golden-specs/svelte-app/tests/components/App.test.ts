import { render, screen } from '@testing-library/svelte';
import { expect, test } from 'vitest';
import App from '#lib/components/App.svelte';

test('in a plain browser the page shows a preview report of the browser itself', async () => {
	render(App);
	expect(await screen.findByText('This browser')).toBeInTheDocument();
	expect(screen.getByRole('heading', { name: 'Displays' })).toBeInTheDocument();
});
