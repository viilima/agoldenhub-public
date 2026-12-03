// Version strings as GitHub tags and the apps write them ("v1.2.0", "1.2", "1.10.3").

const numbers = (version: string | null | undefined): number[] =>
	(version ?? '')
		.replace(/^[vV]/, '')
		.split('.')
		.map((part) => parseInt(part, 10) || 0);

/** 1 when a is newer, -1 when b is, 0 when equal ("1.2" equals "1.2.0") */
export function compareVersions(a: string, b: string): number {
	const x = numbers(a),
		y = numbers(b);
	for (let i = 0; i < Math.max(x.length, y.length); i++) {
		const p = x[i] ?? 0,
			q = y[i] ?? 0;
		if (p !== q) return p > q ? 1 : -1;
	}
	return 0;
}

/** "v1.2.0" -> "1.2": no leading v, no trailing ".0" past the second part */
export function tidyVersion(version: string | null | undefined): string {
	const parts = (version ?? '').trim().replace(/^[vV]/, '').split('.');
	while (parts.length > 2 && parts[parts.length - 1] === '0') parts.pop();
	return parts.join('.');
}
