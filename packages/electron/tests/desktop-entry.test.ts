import { describe, expect, test } from 'vitest';
import { execProgram, startsFile } from '../src/desktop-entry.js';

describe('execProgram', () => {
	test.each([
		['/x/App.AppImage --hidden', '/x/App.AppImage'],
		['"/x/My App.AppImage" --hidden', '/x/My App.AppImage'],
		['"/x/100%%.AppImage"', '/x/100%.AppImage'],
		// one backslash in the name: \\\\ in the file (quoting, then the string's own escaping)
		['"/x/back\\\\\\\\slash.AppImage"', '/x/back\\slash.AppImage'],
		['', '']
	])('%s starts %s', (value, prog) => {
		expect(execProgram(value)).toBe(prog);
	});
});

test('startsFile matches the program of an Exec= line, not a file whose name only contains it', () => {
	const text = '[Desktop Entry]\nName=X\nExec="/x/App.AppImage" --hidden\n';
	expect(startsFile(text, '/x/App.AppImage')).toBe(true);
	expect(startsFile(text, '/x/App')).toBe(false);
	expect(startsFile('Exec=/y/Other.AppImage', '/x/App.AppImage')).toBe(false);
});
