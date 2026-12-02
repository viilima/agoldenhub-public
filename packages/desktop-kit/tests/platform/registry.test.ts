import { assert, test } from 'vitest';
import { parseRegQuery, runEntryExe } from '../../src/platform/registry.js';

test('reg query rows keep their key, names with spaces, and data', () => {
	const out =
		'HKEY_CURRENT_USER\\A\\1\r\n    ExecutablePath    REG_SZ    C:\\a\\b.exe\r\n    IsPromoted    REG_DWORD    0x0\r\n\r\n' +
		'HKEY_CURRENT_USER\\B\r\n    My Value    REG_SZ    foo bar\r\n';
	assert.deepStrictEqual(parseRegQuery(out), [
		{ key: 'HKEY_CURRENT_USER\\A\\1', name: 'ExecutablePath', data: 'C:\\a\\b.exe' },
		{ key: 'HKEY_CURRENT_USER\\A\\1', name: 'IsPromoted', data: '0x0' },
		{ key: 'HKEY_CURRENT_USER\\B', name: 'My Value', data: 'foo bar' }
	]);
	assert.deepStrictEqual(parseRegQuery(''), []);
});

test('reg query: empty values, other REG_ types and \\n line ends', () => {
	const out =
		'HKEY_CURRENT_USER\\Software\\Run\n' +
		'    Empty    REG_SZ    \n' +
		'    Path    REG_EXPAND_SZ    %LOCALAPPDATA%\\x.exe\n' +
		'    Bin    REG_BINARY    00FF\n';
	assert.deepStrictEqual(parseRegQuery(out), [
		{ key: 'HKEY_CURRENT_USER\\Software\\Run', name: 'Empty', data: '' },
		{ key: 'HKEY_CURRENT_USER\\Software\\Run', name: 'Path', data: '%LOCALAPPDATA%\\x.exe' },
		{ key: 'HKEY_CURRENT_USER\\Software\\Run', name: 'Bin', data: '00FF' }
	]);
});

test('reg query: lines that are not values are skipped, a key in lower case still counts', () => {
	const out =
		'hkey_local_machine\\X\r\n' +
		'\tTabbed\tREG_SZ\tno\r\n' +
		'  Two    REG_SZ    spaces before the name\r\n' +
		'    Kept    REG_DWORD    0x1\r\n' +
		'ERROR: The system was unable to find the specified registry key or value.\r\n';
	assert.deepStrictEqual(parseRegQuery(out), [
		{ key: 'hkey_local_machine\\X', name: 'Kept', data: '0x1' }
	]);
});

test('reg query: values before any key have an empty key; non-text input gives nothing', () => {
	assert.deepStrictEqual(parseRegQuery('    A    REG_SZ    b'), [
		{ key: '', name: 'A', data: 'b' }
	]);
	assert.deepStrictEqual(parseRegQuery(null), []);
	assert.deepStrictEqual(parseRegQuery(undefined), []);
});

test('a Run entry gives the exe it starts, never one whose name only contains it', () => {
	assert.strictEqual(runEntryExe('"C:\\Program Files\\X\\FlipFuse.exe" --hidden'), 'flipfuse.exe');
	assert.strictEqual(runEntryExe('C:\\Users\\me\\aGolden\\FlipFuse.exe --hidden'), 'flipfuse.exe');
	assert.strictEqual(runEntryExe('C:\\a b\\FlipFuse.exe'), 'flipfuse.exe');
	assert.strictEqual(runEntryExe('"C:\\x\\myflipfuse.exe"'), 'myflipfuse.exe');
	assert.strictEqual(runEntryExe('  '), '');
});
