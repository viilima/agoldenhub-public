// The theme (Dark, Light, AMOLED) while the page runs: keeps it, saves it and tells the phone's bars. The first paint
// (themes.ts, from each page's boot module) has put it on <html> already; when it hasn't yet (this module evaluated
// first), the same saved-or-system choice is used, so the order of imports doesn't matter. Until one is saved, it
// follows the system's light or dark while the app runs (a tray app runs for days; Electron and the WebView pass
// changes on).
import { on } from 'svelte/events';
import { read, write } from './storage.js';
import { THEME_KEY, type ThemeName, asTheme, savedTheme } from './themes.js';

const SYSTEM_LIGHT = '(prefers-color-scheme: light)';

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
		// a plain listener, not MediaQuery + $effect: what changes is <html> and the phone's bars, outside any component
		try {
			on(matchMedia(SYSTEM_LIGHT), 'change', (event) => {
				if (!asTheme(read(THEME_KEY))) this.#show(event.matches ? 'light' : 'dark');
			});
		} catch {
			// no matchMedia, or a MediaQueryList without listeners (an old WebView): the theme just doesn't follow
		}
	}

	set(name: string): void {
		const theme = asTheme(name);
		if (!theme) return;
		write(THEME_KEY, theme);
		this.#show(theme);
	}

	#show(theme: ThemeName): void {
		this.current = theme;
		document.documentElement.setAttribute('data-agtheme', theme);
		paintPhoneBars(theme);
	}
}

export const theme = new Theme();
