// What every aGolden app's Electron does differently from Electron's defaults. Each is called from the app's start(),
// before Electron is ready.
import { app } from 'electron';

/** no spelling dictionary downloaded from Google when the app opens */
export function noSpellcheck(): void {
	app.on('session-created', (s) => {
		try {
			s.setSpellCheckerEnabled(false);
			s.setSpellCheckerLanguages([]);
		} catch {}
	});
}

/** Ctrl + / Ctrl - / Ctrl 0 change the text size (each aGolden page handles it), instead of Electron's own zoom */
export function textSizeKeys(): void {
	app.on('web-contents-created', (_e, wc) => {
		wc.on('before-input-event', (e, i) => {
			if (
				i.type === 'keyDown' &&
				(i.control || i.meta) &&
				!i.alt &&
				['+', '=', '-', '_', '0'].includes(i.key)
			) {
				e.preventDefault();
				wc.executeJavaScript(`window.agTextSize && agTextSize.key(${JSON.stringify(i.key)})`).catch(
					() => {}
				);
			}
		});
	});
}
