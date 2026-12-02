// The theme (Dark, Light, AMOLED). The first-paint script in lib/boot.ts puts the saved one on <html> (data-agtheme)
// before anything shows; from then on this keeps it, saves it and tells the phone's bars.
import { write } from '@agoldenhub/page';

const STORAGE_KEY = 'agolden-theme';
const THEMES = ['dark', 'light', 'amoled'] as const;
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
	}

	set(name: string): void {
		const theme = asTheme(name);
		if (!theme) return;
		write(STORAGE_KEY, theme);
		this.current = theme;
		document.documentElement.setAttribute('data-agtheme', name);
		paintPhoneBars(name);
	}
}

export const theme = new Theme();
