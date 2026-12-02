import { ClaudeKey, localKeyStore } from '@agoldenhub/page';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { claudeTexts } from '../src/claude-texts.js';
import ClaudeCard from '../src/ClaudeCard.svelte';
import { text } from './snippets.js';

const STORAGE_KEY = 'test.claude.key';
const field = (): HTMLInputElement => screen.getByPlaceholderText('Claude API key (sk-ant-…)');

beforeEach(() => {
	localStorage.clear();
});

test('the field starts with the saved key, and keeps what was typed', async () => {
	localStorage.setItem(STORAGE_KEY, 'sk-1');
	const claudeKey = new ClaudeKey(localKeyStore(STORAGE_KEY));
	render(ClaudeCard, { props: { claudeKey, children: text('What it is for.') } });
	expect(field()).toHaveValue('sk-1');
	expect(screen.getByText('Key saved.')).toBeInTheDocument();
	expect(screen.getByText('What it is for.')).toBeInTheDocument();
	await userEvent.clear(field());
	await userEvent.type(field(), ' sk-2 ');
	field().blur();
	expect(claudeKey.value).toBe('sk-2');
	expect(field()).toHaveValue(' sk-2 ');
	expect(localStorage.getItem(STORAGE_KEY)).toBe('sk-2');
});

test('the heading shows unless the start setup puts its own', () => {
	const claudeKey = new ClaudeKey(localKeyStore(STORAGE_KEY));
	const { container, unmount } = render(ClaudeCard, { props: { claudeKey } });
	expect(container.querySelector('.card .sec')).toHaveTextContent('Claude');
	unmount();
	const bare = render(ClaudeCard, { props: { claudeKey, heading: false } });
	expect(bare.container.querySelector('.card .sec')).toBeNull();
});

test('a key from a store that answers later fills the field then', async () => {
	let answer: (key: string) => void = () => {};
	const claudeKey = new ClaudeKey({
		load: () =>
			new Promise<string>((resolve) => {
				answer = resolve;
			}),
		save: () => {}
	});
	render(ClaudeCard, { props: { claudeKey } });
	expect(field()).toHaveValue('');
	answer('sk-host');
	await vi.waitFor(() => {
		expect(field()).toHaveValue('sk-host');
	});
});

test('in French: its words, and the line under the field from the key’s status', async () => {
	const claudeKey = new ClaudeKey(localKeyStore(STORAGE_KEY));
	render(ClaudeCard, { props: { claudeKey, texts: claudeTexts('fr') } });
	const french = screen.getByPlaceholderText("Clé d'API Claude (sk-ant-…)");
	await userEvent.type(french, 'sk-3');
	french.blur();
	expect(screen.getByText('Clé enregistrée.')).toBeInTheDocument();
	expect(screen.getByText(/^Pour utiliser Claude ici/)).toBeInTheDocument();
});
