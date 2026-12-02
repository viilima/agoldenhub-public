import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// the language is resolved when a message is read; each test loads a fresh copy of the package (and its runtime)
const load = async () => {
	vi.resetModules();
	return await import('../src/index.js');
};

const systemLanguages = (languages: string[]) =>
	vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);

beforeEach(() => {
	localStorage.clear();
	document.documentElement.lang = '';
	systemLanguages(['en-US', 'en']);
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('the language on screen', () => {
	test('is the one the user picked, before the system’s', async () => {
		localStorage.setItem('ag-lang', 'fr');
		const i18n = await load();
		expect(i18n.currentLocale()).toBe('fr');
		expect(i18n.m.setup_title()).toBe('Configuration de départ');
	});

	test('is the system’s when nothing was picked (a variant of it counts: fr-CA is fr)', async () => {
		systemLanguages(['fr-CA', 'en']);
		const i18n = await load();
		expect(i18n.currentLocale()).toBe('fr');
		expect(i18n.chosenLanguage()).toBe('system');
	});

	test('is English when the system’s language is one the page doesn’t have', async () => {
		systemLanguages(['de-DE', 'de']);
		const i18n = await load();
		expect(i18n.currentLocale()).toBe('en');
		expect(i18n.m.setup_title()).toBe('Start setup');
	});

	test('is English when the system says nothing', async () => {
		systemLanguages([]);
		expect((await load()).currentLocale()).toBe('en');
	});

	test('ignores a saved choice that is no language of the page', async () => {
		localStorage.setItem('ag-lang', 'xx');
		systemLanguages(['fr']);
		const i18n = await load();
		expect(i18n.currentLocale()).toBe('fr');
		expect(i18n.chosenLanguage()).toBe('system');
	});

	test('is never saved by reading it (following the system stays a choice)', async () => {
		systemLanguages(['fr']);
		(await load()).m.setup_title();
		expect(localStorage.getItem('ag-lang')).toBeNull();
	});
});

describe('chooseLanguage', () => {
	test('saves a language and reloads the page into it', async () => {
		const i18n = await load();
		const reload = vi.fn();
		const beforeReload = vi.fn();
		expect(i18n.chooseLanguage('fr', { reload, beforeReload })).toBe(true);
		expect(localStorage.getItem('ag-lang')).toBe('fr');
		expect(beforeReload).toHaveBeenCalledBefore(reload);
		expect(reload).toHaveBeenCalledOnce();
	});

	test('saves without reloading when the language on screen stays the same', async () => {
		const i18n = await load();
		const reload = vi.fn();
		expect(i18n.chooseLanguage('en', { reload })).toBe(false);
		expect(localStorage.getItem('ag-lang')).toBe('en');
		expect(reload).not.toHaveBeenCalled();
	});

	test('"the same as the system" forgets the choice', async () => {
		localStorage.setItem('ag-lang', 'fr');
		const i18n = await load();
		const reload = vi.fn();
		expect(i18n.chooseLanguage('system', { reload })).toBe(true);
		expect(localStorage.getItem('ag-lang')).toBeNull();
		expect(reload).toHaveBeenCalledOnce();
	});
});

test('paintLanguage puts the language on screen on <html lang>', async () => {
	localStorage.setItem('ag-lang', 'fr');
	(await load()).paintLanguage();
	expect(document.documentElement.lang).toBe('fr');
});

test('every language has its names, and there is more than one to pick from', async () => {
	const i18n = await load();
	expect(Object.keys(i18n.LANGUAGE_NAMES).sort()).toEqual([...i18n.locales].sort());
	expect(i18n.LANGUAGE_NAMES.fr.own).toBe('Français');
	expect(i18n.hasLanguageChoice).toBe(true);
});
