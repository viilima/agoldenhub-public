import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	return { root: tempDir() };
});
vi.mock('electron', async () => (await import('../support/fixtures.js')).electronStub(root));

const { githubHeaders } = await import('../../src/core/gh-headers.js');
const system = process.platform === 'linux' ? 'Linux' : 'Windows';

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});

describe('githubHeaders', () => {
	test('without update-config.json: no token, the app and system in the User-Agent', async () => {
		expect(await githubHeaders('aGoldenX')()).toEqual({
			Accept: 'application/vnd.github+json',
			'User-Agent': `aGoldenX-${system}`,
			'X-GitHub-Api-Version': '2022-11-28'
		});
	});
	test("CI's token is sent, and a download asks for the file", async () => {
		fs.writeFileSync(path.join(root, 'update-config.json'), JSON.stringify({ token: 't0k' }));
		expect(await githubHeaders('aGoldenY')('application/octet-stream')).toMatchObject({
			Accept: 'application/octet-stream',
			Authorization: 'Bearer t0k'
		});
	});
	test('a token that is not a string is no token', async () => {
		fs.writeFileSync(path.join(root, 'update-config.json'), JSON.stringify({ token: 7 }));
		expect(await githubHeaders('aGoldenZ')()).not.toHaveProperty('Authorization');
	});
});
