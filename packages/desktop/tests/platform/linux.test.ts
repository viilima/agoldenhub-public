import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, test, vi } from 'vitest';
import type { App } from '../../src/base/index.js';

const { root } = await vi.hoisted(async () => {
	const { tempDir } = await import('../support/fixtures.js');
	const root = tempDir();
	// where the app menu entries go: read when the kit's linux.ts loads
	process.env.XDG_DATA_HOME = `${root}/share`;
	return { root };
});
const linux = await import('../../src/platform/linux.js');

afterAll(() => {
	fs.rmSync(root, { recursive: true, force: true });
});
const app: App = { key: 'timer', name: 'Timer', icon: '', desc: 'Counts', repo: 'r', on: [] };
const menuFile = path.join(root, 'share', 'applications', 'MyTimer.desktop');

// the entries themselves are the kit's (packages/desktop-kit/tests/platform/linux.test.ts): here, only the hub's mark
describe("the hub's app-menu entries", () => {
	const file = '/home/me/Apps/MyTimer.AppImage';
	test('menuAdd marks the entry with X-aGoldenHub and the app key', async () => {
		expect(await linux.menuAdd(app, file, null)).toBe(true);
		const text = fs.readFileSync(menuFile, 'utf8');
		expect(text).toMatch(/^X-aGoldenHub=timer$/m);
		expect(text).toContain('Comment=Counts');
	});
	test('menuRemove deletes only an entry aGoldenHub made', async () => {
		fs.writeFileSync(menuFile, '[Desktop Entry]\nName=Mine\n');
		await linux.menuRemove(file);
		expect(fs.existsSync(menuFile)).toBe(true);
		await linux.menuAdd(app, file, null);
		await linux.menuRemove(file);
		expect(fs.existsSync(menuFile)).toBe(false);
	});
});
