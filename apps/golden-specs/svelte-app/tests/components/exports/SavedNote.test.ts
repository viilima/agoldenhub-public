import { render, screen } from '@testing-library/svelte';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { exportsState } from '#lib/components/exports/exports.svelte.js';
import SavedNote from '#lib/components/exports/SavedNote.svelte';
import { hostInfo } from '#lib/state/index.js';

const jpg = { path: '/f/a.jpg', name: 'a.jpg', uri: '' };
const txt = { path: '/f/a.txt', name: 'a.txt', uri: '' };

beforeEach(() => {
	exportsState.clear();
	hostInfo.canShare = false;
	hostInfo.canShow = false;
});
afterEach(() => {
	delete window.HUBW;
});

function saved(downloaded = false) {
	exportsState.picture = jpg;
	exportsState.text = txt;
	exportsState.note = {
		kind: 'saved',
		what: 'report',
		names: ['a.jpg', 'a.txt'],
		where: downloaded ? '' : '/f',
		downloaded
	};
}

const buttons = () => screen.queryAllByRole('button').map((b) => b.textContent.trim());

test('desktop: where the files went, then Open the picture, Open the text, Open folder', () => {
	window.HUBW = { call: () => Promise.resolve({}) };
	hostInfo.canShow = true;
	saved();
	render(SavedNote);
	expect(screen.getByRole('status')).toHaveTextContent('Saved: a.jpg and a.txt in /f.');
	expect(buttons()).toEqual(['Open the picture', 'Open the text', 'Open folder']);
});

test('Android: Share the picture instead of Open folder', () => {
	window.HUBW = { call: () => Promise.resolve({}) };
	hostInfo.canShare = true;
	saved();
	render(SavedNote);
	expect(buttons()).toEqual(['Open the picture', 'Open the text', 'Share the picture']);
});

test('a plain browser: the files are in the downloads, no buttons', () => {
	saved(true);
	render(SavedNote);
	expect(screen.getByRole('status')).toHaveTextContent('Saved: a.jpg and a.txt in your downloads.');
	expect(buttons()).toEqual([]);
});

test('after a quick summary alone, only the picture opens', () => {
	window.HUBW = { call: () => Promise.resolve({}) };
	exportsState.picture = jpg;
	exportsState.note = {
		kind: 'saved',
		what: 'summary',
		names: ['a.jpg'],
		where: '',
		downloaded: false
	};
	render(SavedNote);
	expect(screen.getByRole('status')).toHaveTextContent(
		'Saved the quick summary: a.jpg in the save folder.'
	);
	expect(buttons()).toEqual(['Open the picture']);
});

test("a failure is said in words, the host's code explained", () => {
	exportsState.note = { kind: 'failed', why: 'write' };
	render(SavedNote);
	expect(screen.getByRole('status')).toHaveTextContent(
		"Couldn't save it: the file couldn't be written."
	);
});

test('Open the picture asks the host to open it', async () => {
	const call = vi.fn(() => Promise.resolve({}));
	window.HUBW = { call };
	saved();
	render(SavedNote);
	await userEvent.click(screen.getByRole('button', { name: 'Open the picture' }));
	expect(call).toHaveBeenCalledWith('openFile', { path: '/f/a.jpg' });
});
