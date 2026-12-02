/* What a web address's name resolves to, checked before each request: a public name that points at this PC or the
 * home network (a wildcard DNS name, DNS rebinding) is refused. The connection itself still resolves the name again,
 * so a name that changes its answer in between is not fully covered (Node's fetch offers no way to pin the address
 * without another dependency). */
import { lookup } from 'node:dns/promises';
import { publicIp } from './address.js';

/** true when every address `host` resolves to is public; false when one isn't, or it doesn't resolve */
export async function resolvesPublic(host: string): Promise<boolean> {
	const name = host.replace(/^\[|\]$/g, '');
	try {
		const all = await lookup(name, { all: true, order: 'verbatim' });
		return all.length > 0 && all.every((a) => publicIp(a.address));
	} catch {
		return false;
	}
}
