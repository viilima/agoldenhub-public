import { afterEach, expect, test, vi } from 'vitest';
import { readAsDataUrl } from '../src/files.js';

afterEach(() => {
	vi.restoreAllMocks();
});

test('readAsDataUrl gives the file as a data: URL', async () => {
	expect(await readAsDataUrl(new File(['abc'], 'a.mp3', { type: 'audio/mpeg' }))).toBe(
		'data:audio/mpeg;base64,YWJj'
	);
});

test('readAsDataUrl gives null for a file that cannot be read', async () => {
	vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function (this: FileReader) {
		this.onerror?.(new ProgressEvent('error') as ProgressEvent<FileReader>);
	});
	expect(await readAsDataUrl(new File([new Uint8Array(3)], 'broken.mp3'))).toBeNull();
});
