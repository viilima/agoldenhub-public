import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import ClaudeKeyField from '#lib/claude/ClaudeKeyField.svelte';
import { claudeKey } from '#lib/claude/key.svelte.js';

const field = (): HTMLElement => screen.getByPlaceholderText('Claude API key (sk-ant-…)');

beforeEach(async () => {
	await claudeKey.save('');
	claudeKey.message = '';
	localStorage.clear();
});

test('a password field, holding the saved key', async () => {
	await claudeKey.save('sk-ant-saved');
	render(ClaudeKeyField);
	expect(field()).toHaveAttribute('type', 'password');
	expect(field()).toHaveValue('sk-ant-saved');
});

test('a key typed in is saved trimmed when the field is left, and says so', async () => {
	render(ClaudeKeyField);
	await userEvent.type(field(), '  sk-ant-new  ');
	expect(localStorage.getItem('agc.key')).toBeNull();
	await userEvent.tab();
	expect(claudeKey.value).toBe('sk-ant-new');
	expect(localStorage.getItem('agc.key')).toBe('sk-ant-new');
	expect(await screen.findByText('Key saved.')).toBeInTheDocument();
});

test('emptying the field removes the key', async () => {
	await claudeKey.save('sk-ant-old');
	render(ClaudeKeyField);
	await userEvent.clear(field());
	await userEvent.tab();
	expect(claudeKey.value).toBe('');
	expect(await screen.findByText('Key removed.')).toBeInTheDocument();
});
