import { ClaudeKey, type SealedClaudeKeyStore, localKeyStore } from '@agoldenhub/page';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import ClaudeKeyField from '../src/ClaudeKeyField.svelte';

const STORAGE_KEY = 'test.claude.key';
const field = (): HTMLElement => screen.getByPlaceholderText('Claude API key (sk-ant-…)');
const show = (claudeKey: ClaudeKey) => render(ClaudeKeyField, { props: { claudeKey } });

beforeEach(() => {
	localStorage.clear();
});

test('a password field, holding the saved key', () => {
	localStorage.setItem(STORAGE_KEY, 'sk-ant-saved');
	show(new ClaudeKey(localKeyStore(STORAGE_KEY)));
	expect(field()).toHaveAttribute('type', 'password');
	expect(field()).toHaveValue('sk-ant-saved');
});

test('a key typed in is saved trimmed when the field is left, and says so', async () => {
	const claudeKey = new ClaudeKey(localKeyStore(STORAGE_KEY));
	show(claudeKey);
	await userEvent.type(field(), '  sk-ant-new  ');
	expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
	await userEvent.tab();
	expect(claudeKey.value).toBe('sk-ant-new');
	expect(localStorage.getItem(STORAGE_KEY)).toBe('sk-ant-new');
	expect(await screen.findByText('Key saved.')).toBeInTheDocument();
});

test('emptying the field removes the key', async () => {
	localStorage.setItem(STORAGE_KEY, 'sk-ant-old');
	const claudeKey = new ClaudeKey(localKeyStore(STORAGE_KEY));
	show(claudeKey);
	await userEvent.clear(field());
	await userEvent.tab();
	expect(claudeKey.value).toBe('');
	expect(await screen.findByText('Key removed.')).toBeInTheDocument();
});

test('a host that keeps the key: the field empties after saving and says a key is kept', async () => {
	const save = vi.fn(() => Promise.resolve(true));
	const store: SealedClaudeKeyStore = { sealed: true, has: () => Promise.resolve(false), save };
	const claudeKey = new ClaudeKey(store);
	await claudeKey.load();
	show(claudeKey);
	await userEvent.type(field(), 'sk-ant-secret');
	await userEvent.tab();
	expect(save).toHaveBeenCalledWith('sk-ant-secret');
	expect(await screen.findByText('Key saved, encrypted by this computer.')).toBeInTheDocument();
	const hidden = screen.getByPlaceholderText(
		'A key is saved (hidden): paste another to replace it'
	);
	expect(hidden).toHaveValue('');
	expect(claudeKey.value).toBe('');
});

test('a host that can’t keep it: its reason shows', async () => {
	const store: SealedClaudeKeyStore = {
		sealed: true,
		has: () => Promise.resolve(false),
		save: () => Promise.reject(new Error('This system has no keyring to protect the key with.'))
	};
	const claudeKey = new ClaudeKey(store);
	show(claudeKey);
	await userEvent.type(field(), 'sk-ant-secret');
	await userEvent.tab();
	expect(await screen.findByText(/no keyring/)).toBeInTheDocument();
});
