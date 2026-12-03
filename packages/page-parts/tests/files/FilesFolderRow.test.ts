import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, expect, test, vi } from 'vitest';
import FilesFolderRow from '../../src/files/FilesFolderRow.svelte';
import { changeLine, folderAnswer } from '../../src/files/answer.js';
import { filesFolderTexts } from '../../src/files/texts.js';

/** the desktop app: answers each trayOpt({ __x: 'folder', v }) with `answers[v]` */
function desktop(answers: Record<string, unknown>) {
	const trayOpt = vi.fn((value?: Record<string, unknown>) =>
		Promise.resolve(answers[String(value?.v)] ?? answers.get)
	);
	window.trayOpt = trayOpt;
	return trayOpt;
}
afterEach(() => {
	delete window.trayOpt;
});

test('a plain browser shows no row', () => {
	render(FilesFolderRow);
	expect(screen.queryByText('Where files are saved')).toBeNull();
});

test('the folder in use is shown; Use the default only when another folder is chosen', async () => {
	desktop({ get: { dir: '/home/me/aGolden/aGoldenX/Files', custom: false } });
	render(FilesFolderRow);
	expect(await screen.findByText('/home/me/aGolden/aGoldenX/Files')).toBeInTheDocument();
	expect(screen.queryByRole('button', { name: 'Use the default' })).toBeNull();
});

test('Change… asks the desktop app and says what moved', async () => {
	const trayOpt = desktop({
		get: { dir: '/a', custom: false },
		pick: { dir: '/b', custom: true, moved: 2, failed: [] }
	});
	render(FilesFolderRow);
	await fireEvent.click(await screen.findByRole('button', { name: 'Change…' }));
	expect(await screen.findByRole('status')).toHaveTextContent('2 files moved.');
	expect(trayOpt).toHaveBeenCalledWith({ __x: 'folder', v: 'pick' });
	expect(screen.getByRole('button', { name: 'Use the default' })).toBeInTheDocument();
});

test('an answer that is no folder changes nothing', () => {
	expect([folderAnswer(null), folderAnswer({ dir: 3 }), folderAnswer({ dir: '' })]).toEqual([
		null,
		null,
		null
	]);
});

test('the line after a change: moved, stayed, failed; nothing for no change', () => {
	const a = { dir: '/b', custom: true, moved: 1, left: 0, failed: ['x.jpg'] };
	expect(changeLine(a, filesFolderTexts)).toBe("The file moved. Couldn't move: x.jpg");
	expect(changeLine({ ...a, moved: 0, failed: [], left: 3 }, filesFolderTexts)).toBe(
		'3 files stayed where they were.'
	);
	expect(changeLine({ ...a, moved: 0, failed: [] }, filesFolderTexts)).toBe('');
});
