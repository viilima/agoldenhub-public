import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import SaveDirCard from '#lib/components/savedir/SaveDirCard.svelte';
import { saveDir } from '#lib/components/savedir/savedir.svelte.js';
import { hostInfo } from '#lib/state/index.js';

// the state module is shared by every test here: put it back by hand
beforeEach(() => {
	saveDir.folder = null;
	saveDir.outcome = null;
	saveDir.busy = false;
	hostInfo.platform = 'web';
});
afterEach(() => {
	delete window.HUBW;
});

function host(answers: Record<string, unknown>) {
	const call = vi.fn((name: string) => Promise.resolve(answers[name] ?? { error: 'unknown' }));
	window.HUBW = { call };
	return call;
}

test('hidden in a plain browser', () => {
	render(SaveDirCard);
	expect(screen.queryByText('Where files are saved')).toBeNull();
	expect(screen.queryByRole('button')).toBeNull();
});

test('inside the app: the folder, Change…, and no Use the default for the default folder', async () => {
	host({ saveDirGet: { dir: '/home/me/aGolden/aGoldenSpecs/Files', custom: false } });
	render(SaveDirCard);
	expect(await screen.findByText('/home/me/aGolden/aGoldenSpecs/Files')).toBeInTheDocument();
	expect(screen.getByText('Where files are saved')).toBeInTheDocument();
	expect(screen.getByRole('button', { name: 'Change…' })).toBeInTheDocument();
	expect(screen.queryByRole('button', { name: 'Use the default' })).toBeNull();
});

test('Change… shows the new folder, Use the default and how many files moved', async () => {
	host({
		saveDirGet: { dir: '/home/me/Files', custom: false },
		saveDirPick: { dir: '/media/sd/Specs', custom: true, moved: 3 }
	});
	render(SaveDirCard);
	await userEvent.click(await screen.findByRole('button', { name: 'Change…' }));
	expect(await screen.findByText('/media/sd/Specs')).toBeInTheDocument();
	expect(screen.getByRole('status')).toHaveTextContent(
		'Files are now saved in the folder you picked. 3 saved files moved there too.'
	);
	expect(screen.getByRole('button', { name: 'Use the default' })).toBeInTheDocument();
});

test('Use the default: one file, or none, moved', async () => {
	host({ saveDirReset: { dir: '/home/me/Files', custom: false, moved: 1 } });
	saveDir.folder = { dir: '/media/sd/Specs', custom: true };
	render(SaveDirCard);
	await userEvent.click(screen.getByRole('button', { name: 'Use the default' }));
	expect(await screen.findByText('/home/me/Files')).toBeInTheDocument();
	expect(screen.getByRole('status')).toHaveTextContent(
		'Files are now saved in the default folder. 1 saved file moved there too.'
	);
	saveDir.outcome = { kind: 'picked', moved: 0, failed: 0 };
	await vi.waitFor(() => {
		expect(screen.getByRole('status')).toHaveTextContent(
			/^Files are now saved in the folder you picked\.$/
		);
	});
});

test('a failure is said in words', () => {
	host({ saveDirGet: { dir: '/home/me/Files', custom: false } });
	saveDir.folder = { dir: '/home/me/Files', custom: false };
	saveDir.outcome = { kind: 'failed', why: 'picker' };
	render(SaveDirCard);
	expect(screen.getByRole('status')).toHaveTextContent(
		"The folder couldn't be changed: the folder picker couldn't open."
	);
});

test('Android says the phone or the SD card', () => {
	host({});
	hostInfo.platform = 'android';
	saveDir.folder = { dir: 'Documents/aGoldenApps/aGoldenSpecs', custom: false };
	render(SaveDirCard);
	expect(screen.getByText(/on the phone or the SD card/)).toBeInTheDocument();
});

test("files that couldn't move are said", async () => {
	host({
		saveDirGet: { dir: '/home/me/Files', custom: false },
		saveDirPick: { dir: '/media/sd/Specs', custom: true, moved: 2, failed: 1 }
	});
	render(SaveDirCard);
	await userEvent.click(await screen.findByRole('button', { name: 'Change…' }));
	expect(
		await screen.findByText(/2 saved files moved there too\. 1 file couldn't be moved/)
	).toBeInTheDocument();
});
