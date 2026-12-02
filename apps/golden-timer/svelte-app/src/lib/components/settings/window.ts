/** the desktop app has window options (minimize / close to the tray…): only its preload puts trayOpt on window */
export const hasWindowOptions = (): boolean => typeof window.trayOpt === 'function';
