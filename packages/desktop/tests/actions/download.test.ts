import { describe, expect, test, vi } from 'vitest';

const M = vi.hoisted(() => ({
	pageRun: vi.fn(() => Promise.resolve()),
	download: vi.fn(
		(
			_url: string,
			_dest: string,
			o: { headers?: Record<string, string>; onPercent?: (pct: number) => void }
		): Promise<void> => {
			o.onPercent?.(42);
			return Promise.resolve();
		}
	)
}));
vi.mock('@agoldenhub/desktop-kit/core', () => ({ download: M.download }));
vi.mock('../../src/core/index.js', () => ({
	pageRun: M.pageRun,
	gh: (accept: string) => ({ Accept: accept })
}));

const { download } = await import('../../src/actions/download.js');

// the download itself is the kit's (packages/desktop-kit/tests/core/download.test.ts): here, the hub's part
describe("the hub's download", () => {
	test('asks with the GitHub headers and tells the page each percent for its app', async () => {
		await download('timer', 'https://x/f', '/tmp/f');
		const [url, dest, options] = M.download.mock.calls[0] ?? [];
		expect([url, dest, options?.headers]).toEqual([
			'https://x/f',
			'/tmp/f',
			{ Accept: 'application/octet-stream' }
		]);
		expect(M.pageRun).toHaveBeenCalledWith(
			'window.hubProgress&&window.hubProgress("timer",42,"Downloading… 42%")'
		);
	});
});
