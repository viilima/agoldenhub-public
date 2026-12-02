// The theme (Dark, Light, AMOLED) while the page runs: keeps it, saves it and tells the phone's bars. The first paint
// (themes.ts, from each page's boot module) has put it on <html> already; when it hasn't yet (this module evaluated
// first), the same saved-or-system choice is used, so the order of imports doesn't matter.
import { write } from './storage.js';
import { THEME_KEY, type ThemeName, asTheme, savedTheme } from './themes.js';

declare global {
	interface Window {
		/** Android app: the phone's bars take the page's colors, "theme|css color" (every aGolden Android app) */
		agAndroid?: { theme?(colors: string): void };
	}
}

/** on Android the phone's status and navigation bars take the page's background, with dark or light icons to match */
function paintPhoneBars(name: string): void {
	if (!window.agAndroid?.theme) return;
	setTimeout(() => {
		try {
			window.agAndroid?.theme?.(`${name}|${getComputedStyle(document.body).backgroundColor}`);
		} catch {}
	}, 0);
}

class Theme {
	/** the theme that is on screen */
	current = $state<ThemeName>(
		asTheme(document.documentElement.getAttribute('data-agtheme')) ?? savedTheme()
	);

	constructor() {
		paintPhoneBars(this.current);
	}

	set(name: string): void {
		const theme = asTheme(name);
		if (!theme) return;
		write(THEME_KEY, theme);
		this.current = theme;
		document.documentElement.setAttribute('data-agtheme', name);
		paintPhoneBars(name);
	}
}

export const theme = new Theme();
