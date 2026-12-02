// The three aGolden themes, where the chosen one is kept (the same key in every aGolden app), and the first paint:
// the theme goes on <html> (data-agtheme) before anything shows, so nobody sees the wrong one.
import { read } from './storage.js';

export const THEME_KEY = 'agolden-theme';
export const THEMES = ['dark', 'light', 'amoled'] as const;
export type ThemeName = (typeof THEMES)[number];

/** the theme with this name, or null when there is none */
export const asTheme = (name: string | null): ThemeName | null =>
	THEMES.find((theme) => theme === name) ?? null;

/** the saved choice; without one, Light if the system is light, else Dark */
export function savedTheme(): ThemeName {
	const saved = asTheme(read(THEME_KEY));
	if (saved) return saved;
	const systemLight =
		typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches;
	return systemLight ? 'light' : 'dark';
}

/** First paint: call once, before any component shows (each page's boot module). */
export function paintSavedTheme(): void {
	document.documentElement.setAttribute('data-agtheme', savedTheme());
}
