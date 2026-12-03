/* Which web addresses the app may fetch, search or open: public http(s) only, never this PC or the home network.
 * publicUrl checks the address as written (after URL() has normalised it: `http://2130706433/` is `127.0.0.1`);
 * resolve.ts then checks what its name resolves to before each request (publicIp). */

/** the last two IPv6 groups of an IPv4-mapped address (`::ffff:7f00:1`), as the IPv4 address they hold */
function mappedIpv4(h: string): string | null {
	const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(h);
	if (dotted?.[1]) return dotted[1];
	const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(h);
	if (!hex?.[1] || !hex[2]) return null;
	const hi = parseInt(hex[1], 16),
		lo = parseInt(hex[2], 16);
	return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
}

/** an IPv4 address in a range that isn't the public internet (this PC, the home network, link-local, multicast…) */
function privateIpv4(h: string): boolean {
	const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
	if (!m) return false;
	const a = Number(m[1]),
		b = Number(m[2]);
	return (
		a === 0 || // "this network"
		a === 10 ||
		(a === 192 && b === 0) || // 192.0.0.0/24 protocol assignments, 192.0.2.0/24 documentation
		(a === 198 && (b === 18 || b === 19)) || // benchmarking
		(a === 198 && b === 51 && Number(m[3]) === 100) || // documentation
		(a === 203 && b === 0 && Number(m[3]) === 113) || // documentation
		a === 127 || // this PC
		(a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
		(a === 169 && b === 254) || // link-local
		(a === 172 && b >= 16 && b <= 31) ||
		(a === 192 && b === 168) ||
		a >= 224 // multicast, reserved, broadcast
	);
}

/** an IPv6 address (brackets removed) that isn't the public internet */
function privateIpv6(h: string): boolean {
	if (h === '::1' || h === '::') return true;
	if (/^ff[0-9a-f]{0,2}:/.test(h)) return true; // ff00::/8, multicast
	if (/^64:ff9b:/.test(h)) return true; // NAT64: an IPv4 address behind it
	// IPv4-compatible (::7f00:1, what URL() makes of [::127.0.0.1]): the IPv4 address it holds
	const compat = /^::([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(h);
	if (compat?.[1] && compat[2]) return true;
	if (/^f[cd][0-9a-f]{0,2}:/.test(h)) return true; // fc00::/7, unique local
	if (/^fe[89ab][0-9a-f]?:/.test(h)) return true; // fe80::/10, link-local
	const v4 = mappedIpv4(h);
	return v4 !== null && privateIpv4(v4);
}

/** names that only mean something on this PC or the home network */
const LOCAL_NAME = /(^|\.)(localhost|local|lan|internal|home\.arpa|intranet|corp)$/;

/**
 * Is `url` a public http(s) address? False for anything else: another protocol, a user name or password in it, a
 * private or loopback address (IPv4 or IPv6), a local name (`localhost`, `*.local`, `*.lan`, `*.internal`…), a name
 * without a dot (`http://router/`), and anything URL() can't read.
 */
export function publicUrl(url: unknown): boolean {
	if (typeof url !== 'string') return false;
	let u: URL;
	try {
		u = new URL(url);
	} catch {
		return false;
	}
	if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
	if (u.username || u.password) return false;
	const host = u.hostname.toLowerCase().replace(/\.$/, '');
	if (host.startsWith('[')) return !privateIpv6(host.slice(1, -1));
	if (!host.includes('.')) return false;
	if (LOCAL_NAME.test(host)) return false;
	return !privateIpv4(host);
}

/** a resolved address (IPv4 or IPv6, as dns.lookup gives it) that is on the public internet */
export function publicIp(ip: string): boolean {
	const h = ip.toLowerCase();
	return h.includes(':') ? !privateIpv6(h) : /^\d+\.\d+\.\d+\.\d+$/.test(h) && !privateIpv4(h);
}
