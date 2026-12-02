import { beforeEach, expect, test, vi } from 'vitest';

const KEY = 'agoldenfinder:opt';
const load = async () => {
	const { options } = await import('#lib/components/options/options.svelte.js');
	options.load();
	return options;
};
const saved = (): unknown => JSON.parse(localStorage.getItem(KEY) ?? 'null');

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});

test('a change is saved at once, with what the released app kept beside it', async () => {
	localStorage.setItem(KEY, JSON.stringify({ ai: true }));
	const options = await load();
	options.set('pages', true);
	options.setEngine('tineye', true);
	options.setDepth('quick');
	options.setSort('match');
	expect(saved()).toMatchObject({
		ai: true,
		pages: true,
		depth: 'quick',
		sort: 'match',
		eng: { tineye: true }
	});
});

test('engines lists the ones switched on, in Settings order', async () => {
	const options = await load();
	options.setEngine('iqdb', true);
	options.setEngine('yandex', true);
	expect(options.engines).toEqual(['yandex', 'iqdb']);
});

test('broken saved settings: all off', async () => {
	localStorage.setItem(KEY, '{broken');
	const options = await load();
	expect([options.current.hist, options.engines]).toEqual([false, []]);
});
