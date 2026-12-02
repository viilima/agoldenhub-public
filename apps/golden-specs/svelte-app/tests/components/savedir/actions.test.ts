import { afterEach, beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => {
	vi.resetModules();
});
afterEach(() => {
	delete window.HUBW;
});

/** a desktop host answering each call from `answers` (`{ error: code }` rejects with that code) */
function host(answers: Record<string, unknown>) {
	const call = vi.fn((name: string) =>
		name in answers ? Promise.resolve(answers[name]) : Promise.resolve({ error: 'unknown' })
	);
	window.HUBW = { call };
	return call;
}

const load = async () => ({
	...(await import('#lib/components/savedir/actions.js')),
	saveDir: (await import('#lib/components/savedir/savedir.svelte.js')).saveDir
});

test('the folder is asked for once the app is there', async () => {
	host({ saveDirGet: { dir: '/home/me/aGolden/aGoldenSpecs/Files', custom: false } });
	const { loadFolder, saveDir } = await load();
	await loadFolder();
	expect(saveDir.folder).toEqual({ dir: '/home/me/aGolden/aGoldenSpecs/Files', custom: false });
});

test('a plain browser asks nothing and shows no folder', async () => {
	const { loadFolder, changeFolder, saveDir } = await load();
	await loadFolder();
	await changeFolder();
	expect(saveDir.folder).toBeNull();
	expect(saveDir.outcome).toBeNull();
});

test('a host without the call leaves the folder unknown', async () => {
	host({});
	const { loadFolder, saveDir } = await load();
	await loadFolder();
	expect(saveDir.folder).toBeNull();
});

test('Change… takes the picked folder and how many files moved', async () => {
	host({ saveDirPick: { dir: '/media/sd/Specs', custom: true, moved: 4 } });
	const { changeFolder, saveDir } = await load();
	await changeFolder();
	expect(saveDir.folder).toEqual({ dir: '/media/sd/Specs', custom: true });
	expect(saveDir.outcome).toEqual({ kind: 'picked', moved: 4, failed: 0 });
	expect(saveDir.busy).toBe(false);
});

test('a closed picker changes nothing', async () => {
	host({ saveDirPick: { cancelled: true } });
	const { changeFolder, saveDir } = await load();
	saveDir.folder = { dir: '/old', custom: false };
	await changeFolder();
	expect(saveDir.folder).toEqual({ dir: '/old', custom: false });
	expect(saveDir.outcome).toBeNull();
});

test('Use the default goes back to the default folder', async () => {
	host({ saveDirReset: { dir: '/home/me/aGolden/aGoldenSpecs/Files', custom: false, moved: 1 } });
	const { useDefaultFolder, saveDir } = await load();
	saveDir.folder = { dir: '/media/sd/Specs', custom: true };
	await useDefaultFolder();
	expect(saveDir.folder).toMatchObject({ custom: false });
	expect(saveDir.outcome).toEqual({ kind: 'reset', moved: 1, failed: 0 });
});

test('a failed call or an answer naming no folder says why', async () => {
	host({ saveDirPick: { error: 'picker' }, saveDirReset: { moved: 2 } });
	const { changeFolder, useDefaultFolder, saveDir } = await load();
	await changeFolder();
	expect(saveDir.outcome).toEqual({ kind: 'failed', why: 'picker' });
	await useDefaultFolder();
	expect(saveDir.outcome).toEqual({ kind: 'failed', why: 'unreadable' });
});

test('a change on its way is not started twice', async () => {
	const call = host({ saveDirPick: { cancelled: true } });
	const { changeFolder, saveDir } = await load();
	saveDir.busy = true;
	await changeFolder();
	expect(call).not.toHaveBeenCalled();
});
