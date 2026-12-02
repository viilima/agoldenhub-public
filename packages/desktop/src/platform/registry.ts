/** `reg query` output as one row per value: the key it sits under, its name and its data. reg.exe separates the columns with four spaces. */
interface RegRow {
	key: string;
	name: string;
	data: string;
}
export function parseRegQuery(out: unknown): RegRow[] {
	const rows: RegRow[] = [];
	let key = '';
	for (const line of String(out).split(/\r?\n/)) {
		if (/^HKEY_/i.test(line)) {
			key = line.trim();
			continue;
		}
		const m = /^\s{4}(.+?)\s{4}REG_\w+\s{4}(.*)$/.exec(line);
		if (m?.[1] !== undefined && m[2] !== undefined) rows.push({ key, name: m[1], data: m[2] });
	}
	return rows;
}

/**
 * The program file a Run entry starts, lower case and without its folder: `"C:\x\App.exe" --hidden` and
 * `C:\x\App.exe --hidden` both give `app.exe`. '' when there is no command.
 */
export function runEntryExe(data: string): string {
	const d = data.trim();
	const quoted = /^"([^"]*)"/.exec(d);
	const file = quoted ? quoted[1] : (/^(.*?\.exe)(?=\s|$)/i.exec(d)?.[1] ?? d);
	return (file ?? '').split(/[\\/]/).pop()?.toLowerCase() ?? '';
}
