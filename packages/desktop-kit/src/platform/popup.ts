/* The app's own pop-ups, in the app's own colours (never the system's grey message boxes):
 *   const r = await box(parent, { type, title, message, detail, buttons, defaultId, cancelId, checkboxLabel, checkboxChecked })
 *   → { response: <the button pressed>, checkboxChecked }        (the same answer as dialog.showMessageBox)
 * A small frameless window, centred on `parent` (modal to it) or on the screen when there is none (then on top). Enter
 * presses the default button, Esc the cancel one, closing the window is Cancel. Nothing in it can reach the app: no
 * Node, sandboxed, no preload, an in-memory session of its own, no navigation, no new windows, no permissions; its page
 * (popup-page.ts) puts every text in as plain text and answers through its title, which is checked here. If the window
 * can't be shown, the system's own message box asks instead.
 * In platform/ (not shell/): single.ts asks with it before anything else of the app has started, and base/ has no
 * Electron. */
import { app, BrowserWindow, dialog, nativeTheme, screen, session } from 'electron';

/** any window of the app (Electron hands out the base class from getFocusedWindow() and its subclass from new) */
type AnyWindow = Electron.BrowserWindow;
import {
	asTheme,
	pageOptions,
	pageUrl,
	PALETTE,
	readTitle,
	THEME_KEY,
	type BoxAnswer,
	type BoxOptions,
	type PageOptions,
	type Theme
} from './popup-page.js';

export type { BoxAnswer, BoxOptions, Theme };
const WIDTH = 520;
const PARTITION = 'agolden-popup'; // no "persist:": kept in memory only, shared with no page of the app

/** what the box itself may do: nothing (asked once, the first time a pop-up opens) */
let sealed = false;
function seal(): Electron.Session {
	const s = session.fromPartition(PARTITION);
	if (!sealed) {
		sealed = true;
		s.setPermissionRequestHandler((_wc, _p, cb) => {
			cb(false);
		});
		s.setPermissionCheckHandler(() => false);
	}
	return s;
}

/**
 * The theme the app's page shows (its localStorage, the same key in every aGolden page), asked of `from`; without a
 * page to ask, Light or Dark as the system is, as an aGolden page does before anything is chosen.
 */
async function themeOf(from: AnyWindow | null | undefined): Promise<Theme> {
	const fallback: Theme = nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
	if (!from || from.isDestroyed()) return fallback;
	try {
		const asked: Promise<unknown> = from.webContents.executeJavaScript(
			`(() => { try { return localStorage.getItem(${JSON.stringify(THEME_KEY)}); } catch { return null; } })()`
		);
		const late = new Promise<null>((res) => {
			setTimeout(() => {
				res(null);
			}, 800);
		});
		return asTheme(await Promise.race([asked, late])) ?? fallback;
	} catch {
		return fallback;
	}
}

/** the system's own message box, when the app's can't be shown */
async function native(parent: AnyWindow | null, o: PageOptions): Promise<BoxAnswer> {
	const options: Electron.MessageBoxOptions = {
		type: o.type === 'warning' ? 'warning' : 'info',
		title: o.title,
		message: o.message,
		detail: o.detail,
		buttons: o.buttons,
		defaultId: o.defaultId,
		cancelId: o.cancelId,
		noLink: true,
		...(o.checkboxLabel
			? { checkboxLabel: o.checkboxLabel, checkboxChecked: o.checkboxChecked }
			: {})
	};
	const r = await (parent
		? dialog.showMessageBox(parent, options)
		: dialog.showMessageBox(options));
	return { response: r.response, checkboxChecked: r.checkboxChecked };
}

/** where the box goes: centred on its parent, or on the screen the pointer is on */
function centre(parent: AnyWindow | null, height: number): { x: number; y: number } {
	const area = parent
		? parent.getBounds()
		: screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
	return {
		x: Math.round(area.x + (area.width - WIDTH) / 2),
		y: Math.round(area.y + Math.max(0, (area.height - height) / 2))
	};
}

export interface BoxFrom {
	/** the window to ask the theme of when there is no parent (a hidden window still knows it) */
	themeFrom?: AnyWindow | null;
	/** the theme, when the caller knows it */
	theme?: Theme;
}
/**
 * Asks with the app's own pop-up; the answer is showMessageBox's. Waits for the app to be ready first, so it can be
 * called from start().
 */
export async function box(
	parent: AnyWindow | null | undefined,
	options: BoxOptions,
	from: BoxFrom = {}
): Promise<BoxAnswer> {
	await app.whenReady();
	const owner = parent && !parent.isDestroyed() ? parent : null;
	const o = pageOptions(options, from.theme ?? (await themeOf(owner ?? from.themeFrom)));
	let d: BrowserWindow;
	try {
		d = new BrowserWindow({
			width: WIDTH,
			height: 200,
			useContentSize: true,
			show: false,
			frame: false,
			resizable: false,
			minimizable: false,
			maximizable: false,
			fullscreenable: false,
			...(owner ? { parent: owner, modal: true, skipTaskbar: true } : { alwaysOnTop: true }),
			title: o.title || o.message,
			backgroundColor: PALETTE[o.theme].card,
			webPreferences: {
				session: seal(),
				sandbox: true,
				contextIsolation: true,
				nodeIntegration: false,
				nodeIntegrationInSubFrames: false,
				webSecurity: true,
				spellcheck: false,
				devTools: false,
				navigateOnDragDrop: false
			}
		});
	} catch {
		return native(owner, o);
	}
	d.setMenu(null);
	return new Promise<BoxAnswer>((resolve) => {
		let answered = false;
		const finish = (r: BoxAnswer): void => {
			if (answered) return;
			answered = true;
			clearTimeout(late);
			try {
				if (!d.isDestroyed()) d.destroy();
			} catch {}
			resolve(r);
		};
		const show = (height: number): void => {
			if (d.isDestroyed() || d.isVisible()) return;
			d.setContentSize(WIDTH, height);
			const { x, y } = centre(owner, height);
			d.setPosition(x, y);
			d.show();
			d.focus();
		};
		// laid out but never said how tall: shown at a plain height
		const late = setTimeout(() => {
			show(240);
		}, 3000);
		const wc = d.webContents;
		wc.on('will-navigate', (e) => {
			e.preventDefault();
		});
		wc.on('will-redirect', (e) => {
			e.preventDefault();
		});
		wc.setWindowOpenHandler(() => ({ action: 'deny' }));
		d.on('page-title-updated', (e, title) => {
			e.preventDefault();
			const news = readTitle(title, o);
			if (news && 'size' in news) show(news.size);
			else if (news) finish(news.answer);
		});
		// the page itself didn't load (never a navigation it tried, which is refused above)
		wc.on('did-fail-load', (_e, _code, _text, _url, mainFrame) => {
			if (answered || !mainFrame || d.isVisible()) return;
			answered = true;
			clearTimeout(late);
			try {
				d.destroy();
			} catch {}
			void native(owner, o).then(resolve, () => {
				resolve({ response: o.cancelId, checkboxChecked: false });
			});
		});
		wc.on('render-process-gone', () => {
			finish({ response: o.cancelId, checkboxChecked: false });
		});
		d.on('closed', () => {
			finish({ response: o.cancelId, checkboxChecked: false });
		});
		d.loadURL(pageUrl(o)).catch(() => {}); // a failed load is did-fail-load's
	});
}
