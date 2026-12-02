import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import UpdatesCard from '../src/UpdatesCard.svelte';
import { updatesTexts } from '../src/updates-texts.js';
import { text } from './snippets.js';

const texts = updatesTexts(false);

function show(extra: Partial<{ onforce: () => string | Promise<string>; heading: boolean }> = {}) {
	const props = {
		texts,
		version: '1.2',
		installNow: false,
		oninstallnow: vi.fn<(on: boolean) => void>(),
		oncheck: vi.fn<() => void>(),
		onforce: vi.fn<() => string | Promise<string>>(() => 'Reinstalled.'),
		...extra
	};
	const result = render(UpdatesCard, { props });
	return { props, ...result };
}

test('English and French have the same words', () => {
	expect(Object.keys(updatesTexts(true)).sort()).toEqual(Object.keys(texts).sort());
});

test('heading, version and the install-right-away switch', async () => {
	const { props, container } = show();
	expect(container.querySelector('.card .sec')).toHaveTextContent('Updates');
	expect(screen.getByText('You have v1.2')).toBeInTheDocument();
	await userEvent.click(screen.getByRole('checkbox'));
	expect(props.oninstallnow).toHaveBeenCalledExactlyOnceWith(true);
});

test('no heading in the start setup', () => {
	const { container } = show({ heading: false });
	expect(container.querySelector('.card .sec')).toBeNull();
});

test('Check for updates starts the check and says where its answer shows', async () => {
	const { props } = show();
	await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
	expect(props.oncheck).toHaveBeenCalledOnce();
	expect(screen.getByText('The answer shows at the top of the window.')).toBeInTheDocument();
});

test('Force update needs a second tap, then shows what the app said', async () => {
	const { props } = show();
	await userEvent.click(screen.getByRole('button', { name: 'Force update' }));
	expect(props.onforce).not.toHaveBeenCalled();
	await userEvent.click(screen.getByRole('button', { name: 'Tap again to reinstall it' }));
	expect(props.onforce).toHaveBeenCalledOnce();
	expect(screen.getByText('Reinstalled.')).toBeInTheDocument();
});

test('a force update that answers later, or fails', async () => {
	show({ onforce: () => Promise.reject(new Error('no network')) });
	await userEvent.click(screen.getByRole('button', { name: 'Force update' }));
	await userEvent.click(screen.getByRole('button', { name: 'Tap again to reinstall it' }));
	expect(await screen.findByText("That didn't work: no network")).toBeInTheDocument();
});

test('the app’s own rows come first', () => {
	const { container } = render(UpdatesCard, {
		props: {
			texts,
			version: '1.2',
			installNow: false,
			oninstallnow: vi.fn(),
			oncheck: vi.fn(),
			onforce: vi.fn(() => ''),
			children: text('Check when the app opens')
		}
	});
	expect(container.querySelector('.card .sec + span')).toHaveTextContent(
		'Check when the app opens'
	);
});
