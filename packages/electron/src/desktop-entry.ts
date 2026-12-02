// Reading a Linux .desktop entry's Exec= line: which program it starts. Pure, no disk (the apps that write entries
// quote them their own way).

/**
 * The program an Exec= value starts, as an aGolden app writes it (quoted, Desktop Entry escaping) or as another app does (quoted or not): the string escapes
 * undone, then the quoting, then `%%`. '' when there is none.
 */
export function execProgram(value: string): string {
	const v = value
		.replace(/\\(.)/g, (_m, c: string) =>
			c === 's' ? ' ' : c === 'n' ? '\n' : c === 't' ? '\t' : c === 'r' ? '\r' : c
		)
		.trimStart();
	let prog = '';
	if (v.startsWith('"')) {
		let escaped = false;
		for (const c of v.slice(1)) {
			if (escaped) {
				prog += c;
				escaped = false;
			} else if (c === '\\') escaped = true;
			else if (c === '"') break;
			else prog += c;
		}
	} else prog = v.split(/\s/)[0] ?? '';
	return prog.replace(/%%/g, '%');
}

/** does this .desktop file's text start exactly `file` (not a file whose name only contains it)? */
export const startsFile = (text: string, file: string): boolean =>
	text.split(/\r?\n/).some((l) => l.startsWith('Exec=') && execProgram(l.slice(5)) === file);
