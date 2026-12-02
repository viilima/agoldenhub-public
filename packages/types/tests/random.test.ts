import { expect, test, vi } from 'vitest';
import { cryptoRandom } from '../src/random.js';

test('draws from crypto.getRandomValues, scaled to [0, 1)', () => {
	const spy = vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
		if (array instanceof Uint32Array) array[0] = 2147483648;
		return array;
	});
	expect(cryptoRandom()).toBe(0.5);
	spy.mockRestore();
});

test('stays below 1 and at or above 0', () => {
	for (let draw = 0; draw < 200; draw++) {
		const value = cryptoRandom();
		expect(value).toBeGreaterThanOrEqual(0);
		expect(value).toBeLessThan(1);
	}
});
