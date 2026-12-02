// The theme (Dark, Light, AMOLED). The first-paint script in lib/boot.ts puts the saved one on <html> (data-agtheme)
// before anything shows; from then on this keeps it, saves it and tells the phone's bars. Until one is saved, it follows
// the system's light or dark while the app runs (a tray app runs for days; Electron and the WebView pass changes on).
import { on } from 'svelte/events';
import { read, write } from '#lib/storage.js';

const STORAGE_KEY = 'agolden-theme';
const THEMES = ['dark', 'light', 'amoled'] as const;
const SYSTEM_LIGHT = '(prefers-color-scheme: light)';
type ThemeName = (typeof THEMES)[number];

/** the theme with this name, or null when there is none */
const asTheme = (name: string | null): ThemeName | null =>
	THEMES.find((theme) => theme === name) ?? null;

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
		asTheme(document.documentElement.getAttribute('data-agtheme')) ?? 'dark'
	);

	constructor() {
		paintPhoneBars(this.current);
		// a plain listener, not MediaQuery + $effect: what changes is <html> and the phone's bars, outside any component
		on(matchMedia(SYSTEM_LIGHT), 'change', (event) => {
			if (!asTheme(read(STORAGE_KEY))) this.#show(event.matches ? 'light' : 'dark');
		});
	}

	set(name: string): void {
		const theme = asTheme(name);
		if (!theme) return;
		write(STORAGE_KEY, theme);
		this.#show(theme);
	}

	#show(theme: ThemeName): void {
		this.current = theme;
		document.documentElement.setAttribute('data-agtheme', theme);
		paintPhoneBars(theme);
	}
}

export const theme = new Theme();
