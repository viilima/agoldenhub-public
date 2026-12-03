import { describe, expect, test, vi } from 'vitest';

const M = vi.hoisted(() => ({
	pageRun: vi.fn(() => Promise.resolve()),
	download: vi.fn(
		(
			_url: string,
			_dest: string,
			o: {
				headers?: Record<string, string>;
				onPercent?: (pct: number) => void;
				expect?: { sha?: string; size?: number };
				allowHost?: (h: string) => boolean;
			}
		): Promise<void> => {
			o.onPercent?.(42);
			return Promise.resolve();
		}
	)
}));
vi.mock('@agoldenhub/desktop-kit/core', () => ({
	download: M.download,
	isGitHubHost: (h: string) => h.endsWith('github.com')
}));
vi.mock('../../src/core/index.js', () => ({
	pageRun: M.pageRun,
	gh: (accept: string) => ({ Accept: accept })
}));

const { download } = await import('../../src/actions/download.js');

// the download itself is the kit's (packages/desktop-kit/tests/core/download.test.ts): here, the hub's part
describe("the hub's download", () => {
	test('asks with the GitHub headers and tells the page each percent for its app', async () => {
		await download('timer', 'https://x/f', '/tmp/f', { sha: 'ab', size: 3 });
		const [url, dest, options] = M.download.mock.calls[0] ?? [];
		expect([url, dest, options?.headers, options?.expect]).toEqual([
			'https://x/f',
			'/tmp/f',
			{ Accept: 'application/octet-stream' },
			{ sha: 'ab', size: 3 }
		]);
		// only GitHub's hosts
		expect(options?.allowHost?.('api.github.com')).toBe(true);
		expect(options?.allowHost?.('evil.example')).toBe(false);
		expect(M.pageRun).toHaveBeenCalledWith(
			'window.hubProgress&&window.hubProgress("timer",42,"Downloading… 42%")'
		);
	});
});
