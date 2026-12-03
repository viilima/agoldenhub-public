import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ChecksumError } from '@agoldenhub/desktop-kit/actions';

const M = vi.hoisted(() => ({
	latestRelease: vi.fn(),
	fetchChecked: vi.fn(),
	replaceSelf: vi.fn(() => Promise.resolve()),
	portableFile: vi.fn(() => Promise.resolve('/apps/aGoldenNoise.AppImage')),
	tellPage: vi.fn(() => Promise.resolve())
}));
vi.mock('electron', () => ({ app: { getAppPath: () => '/nowhere' } }));
vi.mock('@agoldenhub/desktop-kit/core', async (load) => ({
	...(await load<typeof import('@agoldenhub/desktop-kit/core')>()),
	latestRelease: M.latestRelease
}));
vi.mock('@agoldenhub/desktop-kit/actions', async (load) => ({
	...(await load<typeof import('@agoldenhub/desktop-kit/actions')>()),
	fetchChecked: M.fetchChecked,
	replaceSelf: M.replaceSelf
}));
vi.mock('../../src/platform/index.js', () => ({ portableFile: M.portableFile }));
vi.mock('../../src/core/index.js', () => ({
	ghHeaders: (accept = 'json') => Promise.resolve({ Accept: accept }),
	tellPage: M.tellPage
}));

const { updateCheck, updateInstall } = await import('../../src/actions/update.js');

const release = (version: string, url = 'https://api/x', sha = 'ab') => ({
	status: 200,
	file: { version, url, size: 3, sha }
});
const fetched = { tmp: '/t/x', tmpDir: '/t', drop: () => Promise.resolve() };
beforeEach(() => {
	vi.clearAllMocks();
});

describe('updateCheck', () => {
	test('a newer release with a file for this system is available', async () => {
		M.latestRelease.mockResolvedValueOnce(release('1.7.0'));
		expect(await updateCheck('1.6.0')).toEqual({
			available: true,
			latest: '1.7.0',
			current: '1.6.0'
		});
		expect(M.latestRelease.mock.calls[0]?.[0]).toBe('SirGoldenTaco/agoldennoise-public');
	});
	test('the same version, or no file for this system: not available', async () => {
		M.latestRelease.mockResolvedValueOnce(release('1.6.0'));
		expect(await updateCheck('1.6.0')).toMatchObject({ available: false });
		M.latestRelease.mockResolvedValueOnce(release('2.0.0', ''));
		expect(await updateCheck('1.6.0')).toMatchObject({ available: false, latest: '2.0.0' });
	});
	test('a refusal is http-<status>; no answer is network', async () => {
		M.latestRelease.mockResolvedValueOnce({ status: 403, file: null });
		expect(await updateCheck('1')).toEqual({ error: 'http-403' });
		M.latestRelease.mockRejectedValueOnce(new TypeError('fetch failed'));
		expect(await updateCheck('1')).toEqual({ error: 'network' });
	});
	test('an answer that is not a release (or not JSON) is bad-answer, not network', async () => {
		M.latestRelease.mockRejectedValueOnce(new SyntaxError('Unexpected token <'));
		expect(await updateCheck('1')).toEqual({ error: 'bad-answer' });
		M.latestRelease.mockRejectedValueOnce(
			new Error('GitHub gave an answer that is not a release.')
		);
		expect(await updateCheck('1')).toEqual({ error: 'bad-answer' });
	});
});

describe('updateInstall', () => {
	test('downloads what the check found, checked, replaces this file, then quits', async () => {
		M.latestRelease.mockResolvedValueOnce(release('1.7.0', 'https://api/new', 'cd'));
		await updateCheck('1.6.0');
		M.fetchChecked.mockResolvedValueOnce(fetched);
		const quit = vi.fn();
		expect(await updateInstall(quit)).toEqual({});
		expect(M.fetchChecked.mock.calls[0]?.slice(0, 2)).toEqual(['https://api/new', 'cd']);
		expect(M.replaceSelf.mock.calls[0]).toEqual([
			fetched,
			expect.objectContaining({ self: '/apps/aGoldenNoise.AppImage', version: '1.7.0' })
		]);
		expect(quit).toHaveBeenCalled();
	});
	test('progress goes to the page', async () => {
		M.latestRelease.mockResolvedValueOnce(release('1.7.0'));
		await updateCheck('1.6.0');
		M.fetchChecked.mockImplementationOnce(
			(_u: string, _s: string, o: { onPercent: (p: number) => void }) => {
				o.onPercent(40);
				return Promise.resolve(fetched);
			}
		);
		await updateInstall(() => {});
		expect(M.tellPage).toHaveBeenCalledWith('updateProgress', 40);
	});
	test('pressed twice, the second waits for the first run instead of downloading again', async () => {
		M.latestRelease.mockResolvedValueOnce(release('1.7.0'));
		await updateCheck('1.6.0');
		M.fetchChecked.mockResolvedValueOnce(fetched);
		const quit = vi.fn();
		const answers = await Promise.all([updateInstall(quit), updateInstall(quit)]);
		expect(answers).toEqual([{}, {}]);
		expect(M.fetchChecked).toHaveBeenCalledTimes(1);
		expect(quit).toHaveBeenCalledTimes(1);
	});
	test('not the downloaded file: not-portable', async () => {
		M.portableFile.mockResolvedValueOnce('');
		expect(await updateInstall(() => {})).toEqual({ error: 'not-portable' });
	});
	test('no file, or no SHA-256, in the release: no-asset', async () => {
		M.latestRelease.mockResolvedValueOnce(release('1.7.0', 'https://api/x', ''));
		await updateCheck('1.6.0');
		expect(await updateInstall(() => {})).toEqual({ error: 'no-asset' });
	});
	test('a file that is not the listed one is checksum; the disk refusing is write; nothing quits', async () => {
		M.latestRelease.mockResolvedValue(release('1.7.0'));
		await updateCheck('1.6.0');
		const quit = vi.fn();
		M.fetchChecked.mockRejectedValueOnce(new ChecksumError('no match'));
		expect(await updateInstall(quit)).toEqual({ error: 'checksum' });
		M.fetchChecked.mockRejectedValueOnce(Object.assign(new Error('full'), { code: 'ENOSPC' }));
		expect(await updateInstall(quit)).toEqual({ error: 'write' });
		M.fetchChecked.mockResolvedValueOnce(fetched);
		M.replaceSelf.mockRejectedValueOnce(
			new Error("aGoldenNoise couldn't start its update. Try again.")
		);
		expect(await updateInstall(quit)).toEqual({ error: 'write' });
		M.fetchChecked.mockRejectedValueOnce(new Error('The download failed (500).'));
		expect(await updateInstall(quit)).toEqual({ error: 'network' });
		expect(quit).not.toHaveBeenCalled();
	});
});
