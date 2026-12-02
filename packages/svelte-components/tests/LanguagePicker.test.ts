import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import LanguageCard from '../src/LanguageCard.svelte';
import LanguagePicker from '../src/LanguagePicker.svelte';
import { systemKind } from '../src/language-texts.js';

beforeEach(() => {
	localStorage.clear();
	vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US', 'en']);
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe('LanguagePicker', () => {
	test('"the same as the system" first, with the system’s language, then each language in its own language', () => {
		render(LanguagePicker, { props: { reload: vi.fn() } });
		const choices = screen.getAllByRole('radio');
		expect(choices.map((choice) => choice.textContent.trim())).toEqual([
			'Same as the computer (English)',
			'English',
			'Français'
		]);
		expect(choices[0]).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByRole('radio', { name: 'Français' })).toHaveAttribute('lang', 'fr');
	});

	test('the search finds a language by its own name, without accents, its English name or its code', async () => {
		render(LanguagePicker, { props: { reload: vi.fn() } });
		const search = screen.getByRole('searchbox', { name: 'Search languages' });
		for (const words of ['francais', 'FRENCH', 'fr']) {
			await userEvent.clear(search);
			await userEvent.type(search, words);
			expect(screen.getAllByRole('radio').map((choice) => choice.textContent.trim())).toEqual([
				'Français'
			]);
		}
		await userEvent.clear(search);
		await userEvent.type(search, 'klingon');
		expect(screen.queryAllByRole('radio')).toEqual([]);
		expect(screen.getByText('No language matches.')).toBeInTheDocument();
	});

	test('picking another language saves it and reloads the page in it', async () => {
		const reload = vi.fn();
		const beforeReload = vi.fn();
		render(LanguagePicker, { props: { reload, beforeReload } });
		await userEvent.click(screen.getByRole('radio', { name: 'Français' }));
		expect(localStorage.getItem('ag-lang')).toBe('fr');
		expect(beforeReload).toHaveBeenCalledOnce();
		expect(reload).toHaveBeenCalledOnce();
		expect(screen.getByRole('radio', { name: 'Français' })).toHaveAttribute('aria-checked', 'true');
	});

	test('picking the language already on screen saves it without a reload', async () => {
		const reload = vi.fn();
		render(LanguagePicker, { props: { reload } });
		await userEvent.click(screen.getByRole('radio', { name: 'English' }));
		expect(localStorage.getItem('ag-lang')).toBe('en');
		expect(reload).not.toHaveBeenCalled();
	});

	test('the system is named after the platform', () => {
		expect(systemKind('Mozilla/5.0 (Linux; Android 14) AppleWebKit')).toBe('phone');
		expect(systemKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Electron/45')).toBe('windows');
		expect(systemKind('Mozilla/5.0 (X11; Linux x86_64) Electron/45')).toBe('computer');
	});
});

describe('LanguageCard', () => {
	test('shows the language in use on a button that opens the list, and remembers it open', async () => {
		localStorage.setItem('ag-lang', 'fr');
		render(LanguageCard, { props: { reload: vi.fn() } });
		const menu = screen.getByRole('button', { name: 'Français' });
		expect(menu).toHaveAttribute('aria-expanded', 'false');
		expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
		await userEvent.click(menu);
		expect(screen.getByRole('radiogroup')).toBeInTheDocument();
		expect(screen.getByRole('searchbox')).toHaveFocus();
		expect(localStorage.getItem('ag-lang-open')).toBe('1');
	});
});
