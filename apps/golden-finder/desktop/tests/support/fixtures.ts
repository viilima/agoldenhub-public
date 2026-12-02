// What several test files share: real temporary folders, and web answers built piece by piece.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** a new, empty folder under the system's temporary folder */
export const tempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'agfinder-test-'));

/** `n` bytes of `fill` */
export const bytesOf = (n: number, fill = 7): Uint8Array => new Uint8Array(n).fill(fill);

/** a body that sends `pieces` one after another, then fails with `error` if one is given */
export function bodyOf(pieces: Uint8Array[], error?: Error): ReadableStream<Uint8Array> {
	let i = 0;
	return new ReadableStream<Uint8Array>({
		pull(c) {
			const next = pieces[i++];
			if (next) c.enqueue(next);
			else if (error) c.error(error);
			else c.close();
		}
	});
}

/** a web answer: `status`, `headers`, and a body of `pieces` */
export const answer = (
	status: number,
	headers: Record<string, string> = {},
	pieces: Uint8Array[] = []
): Response =>
	new Response(status === 304 || status === 204 ? null : bodyOf(pieces), { status, headers });

/** a redirect to `location` */
export const redirect = (location: string, status = 302): Response =>
	new Response(null, { status, headers: { location } });
