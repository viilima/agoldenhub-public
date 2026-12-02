// The pop-up's page: what it is handed, how it is locked down, and how its answer is read back.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import {
	PALETTE,
	THEME_KEY,
	THEMES,
	pageHtml,
	pageOptions,
	pageUrl,
	readTitle
} from '../../src/platform/popup-page.js';

const css = (name: string): string =>
	fs.readFileSync(new URL(`../../../${name}`, import.meta.url), 'utf8');

/** the --name: value; pairs of a CSS block */
const tokensOf = (block: string): Record<string, string> => {
	const out: Record<string, string> = {};
	for (const m of block.matchAll(/--([\w-]+):\s*([^;]+);/g)) if (m[1] && m[2]) out[m[1]] = m[2];
	return out;
};

describe('pageOptions', () => {
	test('a box without buttons gets OK, which is both default and cancel', () => {
		expect(pageOptions({ message: 'Hi' }, 'dark')).toMatchObject({
			buttons: ['OK'],
			defaultId: 0,
			cancelId: 0
		});
	});
	test.each([
		[undefined, 2],
		[-1, 2],
		[1.5, 2],
		[3, 2],
		[1, 1]
	])('cancelId %s on three buttons → %i', (cancelId, want) => {
		const o = pageOptions(
			{ message: 'Hi', buttons: ['a', 'b', 'c'], ...(cancelId === undefined ? {} : { cancelId }) },
			'dark'
		);
		expect(o.cancelId).toBe(want);
	});
	test('a default button that does not exist is the first', () => {
		expect(
			pageOptions({ message: 'Hi', buttons: ['a', 'b'], defaultId: 9 }, 'dark').defaultId
		).toBe(0);
	});
});

describe('the page', () => {
	const html = pageHtml();
	const csp = /content="(default-src[^"]+)"/.exec(html)?.[1] ?? '';
	test('loads nothing and runs only its own script and style, by their SHA-256', () => {
		expect(csp).toMatch(/^default-src 'none';/);
		const script = /<script>([\s\S]*)<\/script>/.exec(html)?.[1] ?? '';
		const style = /<style>([\s\S]*)<\/style>/.exec(html)?.[1] ?? '';
		const sha = (s: string): string => createHash('sha256').update(s).digest('base64');
		expect(csp).toContain(`script-src 'sha256-${sha(script)}'`);
		expect(csp).toContain(`style-src 'sha256-${sha(style)}'`);
		expect(csp).not.toContain('unsafe');
	});
	test('a text is never put into the HTML: it travels after the #, read by the script', () => {
		const evil = '<img src=x onerror=alert(1)>';
		const url = pageUrl(pageOptions({ message: evil, detail: evil, buttons: [evil] }, 'dark'));
		const [page = '', hash = ''] = url.split('#');
		expect(decodeURIComponent(page)).toBe(`data:text/html;charset=utf-8,${html}`);
		expect(JSON.parse(decodeURIComponent(hash))).toMatchObject({ message: evil, buttons: [evil] });
		expect(html).not.toContain('innerHTML');
	});
	test('the theme key is the one every aGolden page keeps its theme under', () => {
		expect(css('page/src/themes.ts')).toContain(`THEME_KEY = '${THEME_KEY}'`);
	});
	test.each(THEMES)('the %s colours are the components’ theme.css', (theme) => {
		const tokens = css('svelte-components/src/theme.css');
		const block =
			theme === 'dark'
				? /:root \{([^}]*)\}/.exec(tokens)?.[1]
				: new RegExp(`html\\[data-agtheme='${theme}'\\] \\{([^}]*)\\}`).exec(tokens)?.[1];
		const own = tokensOf(block ?? '');
		const dark = tokensOf(/:root \{([^}]*)\}/.exec(tokens)?.[1] ?? '');
		for (const [k, v] of Object.entries(PALETTE[theme]))
			expect([k, own[k] ?? dark[k]]).toEqual([k, v]);
	});
});

describe('readTitle', () => {
	const o = { buttons: ['Yes', 'No'], cancelId: 1 };
	test('the height, kept between 120 and 640 px', () => {
		expect(readTitle('size:300', o)).toEqual({ size: 300 });
		expect(readTitle('size:5', o)).toEqual({ size: 120 });
		expect(readTitle('size:9999', o)).toEqual({ size: 640 });
		expect(readTitle('size:x', o)).toBeNull();
	});
	test('an answer with a button that exists', () => {
		expect(readTitle('res:{"response":0,"checkboxChecked":true}', o)).toEqual({
			answer: { response: 0, checkboxChecked: true }
		});
	});
	test.each([
		'res:{"response":2,"checkboxChecked":false}',
		'res:{"response":-1,"checkboxChecked":false}',
		'res:{"response":0.5,"checkboxChecked":false}',
		'res:{"response":"0","checkboxChecked":false}',
		'res:{"response":0,"checkboxChecked":"yes"}',
		'res:{"response":0}',
		'res:[0]',
		'res:nope'
	])('anything else that answers is Cancel: %s', (title) => {
		expect(readTitle(title, o)).toEqual({ answer: { response: 1, checkboxChecked: false } });
	});
	test('any other title is nothing', () => {
		expect(readTitle('Hello', o)).toBeNull();
		expect(readTitle('', o)).toBeNull();
	});
});
