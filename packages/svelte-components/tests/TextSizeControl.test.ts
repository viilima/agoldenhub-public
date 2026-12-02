import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import TextSizeControl from '../src/TextSizeControl.svelte';

test('shows the size; A− and A+ ask for a change, a click on the size goes back to 100%', async () => {
	const props = { percent: '110%', onsmaller: vi.fn(), onbigger: vi.fn(), onreset: vi.fn() };
	render(TextSizeControl, { props });
	expect(screen.getByText('110%')).toHaveAttribute('title', 'Back to 100%');
	await userEvent.click(screen.getByRole('button', { name: 'Smaller text' }));
	await userEvent.click(screen.getByRole('button', { name: 'Bigger text' }));
	await userEvent.click(screen.getByText('110%'));
	expect(props.onsmaller).toHaveBeenCalledOnce();
	expect(props.onbigger).toHaveBeenCalledOnce();
	expect(props.onreset).toHaveBeenCalledOnce();
});

test('the words can be another language', () => {
	render(TextSizeControl, {
		props: {
			percent: '100%',
			onsmaller: vi.fn(),
			onbigger: vi.fn(),
			onreset: vi.fn(),
			smallerLabel: 'Texte plus petit',
			biggerLabel: 'Texte plus grand',
			resetTitle: 'Retour à 100 %'
		}
	});
	expect(screen.getByRole('button', { name: 'Texte plus petit' })).toBeInTheDocument();
	expect(screen.getByTitle('Retour à 100 %')).toBeInTheDocument();
});
