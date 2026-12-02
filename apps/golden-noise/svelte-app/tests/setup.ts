import { beforeEach } from 'vitest';
// toBeInTheDocument(), toBeDisabled()… on expect
import '@testing-library/jest-dom/vitest';

// A test that changed a setting leaves its save waiting (state/stored.ts, a real 400 ms timer). Tests load fresh
// modules (vi.resetModules), so that save belongs to the last test's copy and would land in the middle of the next
// test: settle it first, before each file's own beforeEach clears localStorage.
beforeEach(async () => {
	(await import('#lib/state/stored.js')).flush();
});
