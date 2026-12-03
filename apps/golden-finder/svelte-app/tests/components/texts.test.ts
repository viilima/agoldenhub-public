import { isRecord } from '@agoldenhub/types';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';

// every module of words: the language is picked from <html lang> when the module loads, so each language gets fresh
// modules
const MODULES = {
	page: async () => (await import('#lib/components/texts.js')).texts,
	options: async () => (await import('#lib/components/options/texts.js')).texts,
	history: async () => (await import('#lib/components/history/texts.js')).texts,
	settings: async () => (await import('#lib/components/settings/texts.js')).texts,
	links: async () => (await import('#lib/links-texts.js')).linkTexts
} as const;
type Name = keyof typeof MODULES;
const NAMES = Object.keys(MODULES) as Name[];

async function textsIn(lang: string): Promise<Partial<Record<Name, unknown>>> {
	document.documentElement.lang = lang;
	vi.resetModules();
	const loaded: Partial<Record<Name, unknown>> = {};
	for (const name of NAMES) loaded[name] = await MODULES[name]();
	return loaded;
}

/** what a language must match: the same keys at every level, and each function word taking as many arguments */
function shape(value: unknown): unknown {
	if (typeof value === 'function') {
		const args: number[] = Array.from({ length: value.length }, () => 1);
		const result: unknown = Reflect.apply(value, undefined, args);
		return `function(${value.length}) → ${typeof result}`;
	}
	if (Array.isArray(value)) return value.map(shape);
	if (isRecord(value))
		return Object.fromEntries(
			Object.keys(value)
				.sort()
				.map((key) => [key, shape(value[key])])
		);
	return typeof value;
}

let en: Partial<Record<Name, unknown>> = {};
let fr: Partial<Record<Name, unknown>> = {};

beforeAll(async () => {
	en = await textsIn('en');
	fr = await textsIn('fr');
});
afterAll(() => {
	document.documentElement.lang = '';
	vi.resetModules();
});

describe.each(NAMES)('%s', (name) => {
	test('French is picked when the page opens in French', () => {
		expect(JSON.stringify(fr[name])).not.toBe(JSON.stringify(en[name]));
	});
	test('English and French have the same keys, and each function word takes the same arguments', () => {
		expect(shape(fr[name])).toEqual(shape(en[name]));
	});
});
