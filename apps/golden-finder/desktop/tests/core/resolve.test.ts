import { beforeEach, expect, test, vi } from 'vitest';

const M = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock('node:dns/promises', () => ({ lookup: M.lookup }));
const { resolvesPublic } = await import('../../src/core/resolve.js');

beforeEach(() => {
	M.lookup.mockReset();
});

test('a name with only public addresses passes', async () => {
	M.lookup.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]);
	expect(await resolvesPublic('example.com')).toBe(true);
});

test('one private address among them is enough to refuse', async () => {
	M.lookup.mockResolvedValueOnce([
		{ address: '93.184.216.34', family: 4 },
		{ address: '192.168.1.1', family: 4 }
	]);
	expect(await resolvesPublic('mixed.example.com')).toBe(false);
});

test('a name that does not resolve, or resolves to nothing: refused', async () => {
	M.lookup.mockRejectedValueOnce(new Error('ENOTFOUND'));
	expect(await resolvesPublic('nowhere.example')).toBe(false);
	M.lookup.mockResolvedValueOnce([]);
	expect(await resolvesPublic('empty.example')).toBe(false);
});

test('an IPv6 literal is looked up without its brackets', async () => {
	M.lookup.mockResolvedValueOnce([{ address: '2606:2800:220:1::1', family: 6 }]);
	await resolvesPublic('[2606:2800:220:1::1]');
	expect(M.lookup.mock.calls[0]?.[0]).toBe('2606:2800:220:1::1');
});
