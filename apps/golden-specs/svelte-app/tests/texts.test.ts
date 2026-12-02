import { expect, test, vi } from 'vitest';

/** the same keys in English and French, every value filled */
async function both(path: string): Promise<[Record<string, unknown>, Record<string, unknown>]> {
	vi.resetModules();
	document.documentElement.lang = 'en';
	const en = ((await import(path)) as { texts: Record<string, unknown> }).texts;
	vi.resetModules();
	document.documentElement.lang = 'fr';
	const fr = ((await import(path)) as { texts: Record<string, unknown> }).texts;
	document.documentElement.lang = 'en';
	return [en, fr];
}

test.each(['#lib/texts.js', '#lib/components/report/texts.js'])(
	'%s: French has every English word',
	async (path) => {
		const [en, fr] = await both(path);
		expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
		expect(fr).not.toEqual(en);
	}
);
