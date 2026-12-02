// The way in to this package: page code every aGolden page shares that needs the DOM but draws nothing.
export { readAsDataUrl } from './files.js';
export { isFrench } from './language.js';
export { read, readJson, remove, write, writeJson } from './storage.js';
export { textSize } from './textsize.svelte.js';
export { theme } from './theme.svelte.js';
export {
	THEME_KEY,
	THEMES,
	type ThemeName,
	asTheme,
	paintSavedTheme,
	savedTheme
} from './themes.js';
export {
	type AndroidHost,
	type DesktopHost,
	type HostBridge,
	type HostBridgeOptions,
	hostBridge
} from './bridge.js';
