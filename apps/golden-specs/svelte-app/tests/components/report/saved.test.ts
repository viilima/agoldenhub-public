import { expect, test } from 'vitest';
import { parseLevel } from '#lib/components/report/saved.js';

test.each([0, 1, 2, 3])('the released levels are kept (%i)', (l) => {
	expect(parseLevel(l)).toBe(l);
});
test.each([undefined, null, '2', 4, -1, 1.5, {}])('anything else is Detailed (%j)', (v) => {
	expect(parseLevel(v)).toBe(2);
});
