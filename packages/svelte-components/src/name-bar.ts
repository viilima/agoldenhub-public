// What the name bar (NameBar.svelte) shows besides the app's own words. Data and one pure function.

/** the system the page runs on, as the name bar says it ('Web': a plain browser, the dev server) */
export function platformName(userAgent: string): 'Android' | 'Windows' | 'Linux' | 'Web' {
	if (/Android/i.test(userAgent)) return 'Android';
	if (!/Electron/i.test(userAgent)) return 'Web';
	return /Windows/i.test(userAgent) ? 'Windows' : 'Linux';
}

/** the one button on the right */
export interface NameBarButton {
	label: string;
	onclick: () => void;
	disabled?: boolean;
	/** faded out (a result that is going away) */
	faded?: boolean;
	/** gold: the button does something new (an update to install) */
	gold?: boolean;
}
