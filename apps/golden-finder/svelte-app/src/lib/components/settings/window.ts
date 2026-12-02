// Whether the desktop app offers its window and tray options (its preload puts trayOpt on window).
export const hasWindowOptions = (): boolean => typeof window.trayOpt === 'function';
