import { isRecord } from '@agoldenhub/types';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';

// every texts.ts module: its words are read in the language on screen when the module loads (@agoldenhub/i18n: the
// picked one, `ag-lang`), so each language gets fresh modules
const MODULES = {
	page: () => import('#lib/components/texts.js'),
	sound: () => import('#lib/components/sound/texts.js'),
	code: () => import('#lib/components/code/texts.js'),
	file: () => import('#lib/components/file/texts.js'),
	history: () => import('#lib/components/history/texts.js'),
	speakers: () => import('#lib/components/speakers/texts.js'),
	updates: () => import('#lib/components/updates/texts.js')
} as const;
type Name = keyof typeof MODULES;
const NAMES = Object.keys(MODULES) as Name[];

const emptyTexts: Record<Name, unknown> = {
	page: null,
	sound: null,
	code: null,
	file: null,
	history: null,
	speakers: null,
	updates: null
};

async function textsIn(lang: string): Promise<Record<Name, unknown>> {
	localStorage.setItem('ag-lang', lang);
	vi.resetModules();
	const loaded: Partial<Record<Name, unknown>> = {};
	for (const name of NAMES) loaded[name] = (await MODULES[name]()).texts;
	return { ...emptyTexts, ...loaded };
}

/**
 * What a language must match: the same keys at every level, and each word that is a function taking as many
 * arguments and giving a string (called with 1 for each).
 */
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

let en = emptyTexts;
let fr = emptyTexts;

beforeAll(async () => {
	en = await textsIn('en');
	fr = await textsIn('fr');
});
afterAll(() => {
	localStorage.removeItem('ag-lang');
	vi.resetModules();
});

describe.each(NAMES)('%s/texts.ts', (name) => {
	test('French is picked when the page opens in French', () => {
		expect(JSON.stringify(fr[name])).not.toBe(JSON.stringify(en[name]));
	});

	test('English and French have the same keys, and each function word takes the same arguments', () => {
		expect(shape(fr[name])).toEqual(shape(en[name]));
	});
});
