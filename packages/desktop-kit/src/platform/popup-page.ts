/* The page of the app's own pop-up (popup.ts): one fixed page, its texts handed in through the URL's #fragment and
 * put in by its own script as plain text, never as HTML. Its Content Security Policy lets only this script and this
 * style run (by their SHA-256), so nothing else can. The page answers by its title ("size:<px>" once laid out,
 * "res:{json}" when answered), which popup.ts reads and checks (readAnswer). No Electron here. */
import { createHash } from 'node:crypto';
import { isRecord } from '../base/index.js';

/** the aGolden themes, and the key every aGolden page keeps the chosen one under (packages/page/src/themes.ts) */
export const THEMES = ['dark', 'light', 'amoled'] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_KEY = 'agolden-theme';
export const asTheme = (v: unknown): Theme | null => THEMES.find((t) => t === v) ?? null;

/** what box() takes: the same as Electron's dialog.showMessageBox (the parts an aGolden app uses) */
export interface BoxOptions {
	type?: 'none' | 'info' | 'error' | 'question' | 'warning';
	title?: string;
	message: string;
	detail?: string;
	buttons?: string[];
	defaultId?: number;
	cancelId?: number;
	checkboxLabel?: string;
	checkboxChecked?: boolean;
	/** accepted for showMessageBox's sake; the pop-up's buttons are always buttons */
	noLink?: boolean;
}
/** what box() answers: the same as dialog.showMessageBox */
export interface BoxAnswer {
	response: number;
	checkboxChecked: boolean;
}

/** the options the page gets (every field present and checked) */
export interface PageOptions {
	type: string;
	title: string;
	message: string;
	detail: string;
	buttons: string[];
	defaultId: number;
	cancelId: number;
	checkboxLabel: string;
	checkboxChecked: boolean;
	theme: Theme;
}

const index = (v: number | undefined, n: number, fallback: number): number =>
	typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : fallback;
/** the options made whole: at least one button, the default and cancel buttons ones that exist */
export function pageOptions(o: BoxOptions, theme: Theme): PageOptions {
	const buttons = o.buttons?.length ? [...o.buttons] : ['OK'];
	return {
		type: o.type === 'warning' || o.type === 'error' ? 'warning' : 'info',
		title: o.title ?? '',
		message: o.message,
		detail: o.detail ?? '',
		buttons,
		defaultId: index(o.defaultId, buttons.length, 0),
		// like showMessageBox without a cancelId: a "Cancel"/"No" button, else the first one; here simply the last
		cancelId: index(o.cancelId, buttons.length, buttons.length - 1),
		checkboxLabel: o.checkboxLabel ?? '',
		checkboxChecked: o.checkboxChecked === true,
		theme
	};
}

/** The colours of packages/svelte-components/src/theme.css, per theme (a test keeps them the same). */
export const PALETTE: Record<
	Theme,
	Record<'bg' | 'card' | 'card2' | 'line' | 'text' | 'dim' | 'gold' | 'ink' | 'bad', string>
> = {
	dark: {
		bg: '#121417',
		card: '#1b1f25',
		card2: '#232831',
		line: '#2d333d',
		text: '#eceef2',
		dim: '#9aa1ad',
		gold: '#e3b341',
		ink: '#1b1503',
		bad: '#ff7b72'
	},
	light: {
		bg: '#f3f4f6',
		card: '#ffffff',
		card2: '#eceef2',
		line: '#d3d8df',
		text: '#1b1f25',
		dim: '#5b6370',
		gold: '#8c6400',
		ink: '#ffffff',
		bad: '#c22b2b'
	},
	amoled: {
		bg: '#000',
		card: '#0c0d10',
		card2: '#15171b',
		line: '#24282f',
		text: '#eceef2',
		dim: '#9aa1ad',
		gold: '#e3b341',
		ink: '#1b1503',
		bad: '#ff7b72'
	}
};

const vars = (t: Theme): string =>
	Object.entries(PALETTE[t])
		.map(([k, v]) => `--${k}:${v}`)
		.join(';');
const STYLE = `:root{${vars('dark')}}
html[data-agtheme=light]{color-scheme:light;${vars('light')}}
html[data-agtheme=amoled]{color-scheme:dark;${vars('amoled')}}
html[data-agtheme=dark]{color-scheme:dark}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;background:var(--card);color:var(--text);font:14px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;overflow:hidden;user-select:none}
.b{border:1px solid var(--gold);background:var(--card);padding:18px 20px 16px;display:flex;flex-direction:column}
.b.fit{height:100vh}
.h{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--gold);font-weight:700;margin:0 0 6px;-webkit-app-region:drag}
h1{font-size:17px;margin:0 0 8px;font-weight:700;color:var(--text)}
.d{white-space:pre-wrap;overflow-wrap:anywhere;color:var(--dim);font-size:13.5px;margin:0 0 12px;user-select:text;max-height:340px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--gold) transparent}
label{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;margin:0 0 12px;cursor:pointer}
label input{accent-color:var(--gold);margin-top:3px}
.r{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:auto}
button{font:inherit;font-weight:600;font-size:14px;padding:8px 14px;border-radius:11px;border:1px solid var(--line);background:var(--card2);color:var(--text);cursor:pointer;white-space:nowrap}
button.def{background:var(--gold);border-color:var(--gold);color:var(--ink)}
button.warn{color:var(--bad);border-color:var(--bad)}
button:focus-visible,input:focus-visible{outline:2px solid var(--gold);outline-offset:2px}`;

// Runs in the pop-up. Every text goes in with textContent; the theme only by its name.
const SCRIPT = [
	'"use strict";',
	'const $ = (i) => document.getElementById(i);',
	'let O = {};',
	'try { O = JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (e) {}',
	'const s = (v) => (typeof v === "string" ? v : "");',
	'const buttons = Array.isArray(O.buttons) && O.buttons.length ? O.buttons.map(s) : ["OK"];',
	'const pick = (v, d) => (Number.isInteger(v) && v >= 0 && v < buttons.length ? v : d);',
	'const def = pick(O.defaultId, 0), cancel = pick(O.cancelId, buttons.length - 1);',
	'if (["dark", "light", "amoled"].includes(O.theme)) document.documentElement.setAttribute("data-agtheme", O.theme);',
	'$("t").textContent = s(O.title);',
	'$("t").hidden = !s(O.title) || s(O.title) === s(O.message); // the header only when it says something more',
	'$("m").textContent = s(O.message);',
	'$("d").textContent = s(O.detail);',
	'$("d").hidden = !s(O.detail);',
	'if (s(O.checkboxLabel)) { $("cl").hidden = false; $("ct").textContent = s(O.checkboxLabel); $("c").checked = O.checkboxChecked === true; }',
	'let done = false;',
	'const answer = (i) => { if (done) return; done = true; document.title = "res:" + JSON.stringify({ response: i, checkboxChecked: $("c").checked }); };',
	'buttons.forEach((t, i) => {',
	'	const b = document.createElement("button");',
	'	b.type = "button";',
	'	b.textContent = t;',
	'	if (i === def) b.className = "def";',
	'	else if (O.type === "warning" && i !== cancel) b.className = "warn";',
	'	b.addEventListener("click", () => answer(i));',
	'	$("r").appendChild(b);',
	'});',
	'document.addEventListener("keydown", (e) => {',
	'	if (e.key === "Escape") { e.preventDefault(); answer(cancel); }',
	'	else if (e.key === "Enter") {',
	'		// the button that has the focus, else the default one',
	'		const i = [...$("r").children].indexOf(document.activeElement);',
	'		e.preventDefault();',
	'		answer(i >= 0 ? i : def);',
	'	}',
	'});',
	'$("r").children[def]?.focus();',
	'// its natural height, measured before it is made to fill the window',
	'requestAnimationFrame(() => { document.title = "size:" + Math.ceil($("b").offsetHeight); $("b").classList.add("fit"); });'
].join('\n');

const sha = (s: string): string => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
/** the pop-up's whole page: only its own style and script may run, nothing may load */
export const pageHtml = (): string =>
	[
		'<!doctype html><html><head><meta charset="utf-8">',
		`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${sha(STYLE)}; script-src ${sha(SCRIPT)}; base-uri 'none'; form-action 'none'">`,
		`<title></title><style>${STYLE}</style></head><body>`,
		'<div class="b" id="b" role="alertdialog" aria-labelledby="m" aria-describedby="d"><p class="h" id="t"></p><h1 id="m"></h1><div class="d" id="d"></div>',
		'<label id="cl" hidden><input type="checkbox" id="c"><span id="ct"></span></label><div class="r" id="r"></div></div>',
		`<script>${SCRIPT}</script></body></html>`
	].join('');

/** the URL the pop-up window loads: the page, with its options after the # (read only by its script) */
export const pageUrl = (o: PageOptions): string =>
	`data:text/html;charset=utf-8,${encodeURIComponent(pageHtml())}#${encodeURIComponent(JSON.stringify(o))}`;

/** what the page's title says: its height once laid out, its answer, or nothing this side knows */
export type TitleNews = { size: number } | { answer: BoxAnswer } | null;
/**
 * The page's title, read as news. An answer counts only when its button exists and its box is a true/false;
 * anything else in "res:" is taken as Cancel. A height is kept between 120 and 640 px.
 */
export function readTitle(title: string, o: Pick<PageOptions, 'buttons' | 'cancelId'>): TitleNews {
	if (title.startsWith('size:')) {
		const h = Number(title.slice(5));
		return Number.isFinite(h) ? { size: Math.min(Math.max(Math.ceil(h), 120), 640) } : null;
	}
	if (!title.startsWith('res:')) return null;
	const cancel: BoxAnswer = { response: o.cancelId, checkboxChecked: false };
	let j: unknown;
	try {
		j = JSON.parse(title.slice(4));
	} catch {
		return { answer: cancel };
	}
	if (!isRecord(j)) return { answer: cancel };
	const { response, checkboxChecked } = j;
	return typeof response === 'number' &&
		Number.isInteger(response) &&
		response >= 0 &&
		response < o.buttons.length &&
		typeof checkboxChecked === 'boolean'
		? { answer: { response, checkboxChecked } }
		: { answer: cancel };
}
