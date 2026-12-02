import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import { ClaudeKeyField } from '@agoldenhub/svelte-components';
import { claudeKey } from '#lib/claude/index.js';

const field = (): HTMLElement => screen.getByPlaceholderText('Claude API key (sk-ant-…)');

beforeEach(async () => {
	await claudeKey.save('');
	claudeKey.status = '';
	localStorage.clear();
});

test('a password field, holding the saved key', async () => {
	await claudeKey.save('sk-ant-saved');
	render(ClaudeKeyField, { props: { claudeKey } });
	expect(field()).toHaveAttribute('type', 'password');
	expect(field()).toHaveValue('sk-ant-saved');
});

test('a key typed in is saved trimmed when the field is left, and says so', async () => {
	render(ClaudeKeyField, { props: { claudeKey } });
	await userEvent.type(field(), '  sk-ant-new  ');
	expect(localStorage.getItem('agc.key')).toBeNull();
	await userEvent.tab();
	expect(claudeKey.value).toBe('sk-ant-new');
	expect(localStorage.getItem('agc.key')).toBe('sk-ant-new');
	expect(await screen.findByText('Key saved.')).toBeInTheDocument();
});

test('emptying the field removes the key', async () => {
	await claudeKey.save('sk-ant-old');
	render(ClaudeKeyField, { props: { claudeKey } });
	await userEvent.clear(field());
	await userEvent.tab();
	expect(claudeKey.value).toBe('');
	expect(await screen.findByText('Key removed.')).toBeInTheDocument();
});
