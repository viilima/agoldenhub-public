// A sound as a code (AGN1-XXXXXX-XXXXX-XXXXX-XXXXX-XXXXX): every setting packed into one short string, also the file
// name of a custom sound. Each setting becomes a whole number (its step on its slider), all of them are packed into one
// big number, written in 32 letters and digits that can't be mistaken for each other, plus one check character.
// The format is the released app's: codes people kept or shared must keep loading.
import {
	DEFAULTS,
	GRAINS,
	type SoundParams,
	type Steep,
	STEEPS
} from '#lib/components/sound/presets.js';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const PREFIX = 'AGN1';
/** characters of the packed number; one check character follows */
const BODY = 25;

interface Field {
	readonly size: number;
	readonly encode: (params: SoundParams) => number;
	readonly decode: (n: number, into: SoundParams) => void;
}

const half = (offset: number) => ({
	encode: (v: number) => Math.round((v + offset) * 2),
	decode: (n: number) => n / 2 - offset
});
const shifted = (offset: number) => ({
	encode: (v: number) => Math.round(v) - offset,
	decode: (n: number) => n + offset
});
const steepAt = (n: number): Steep => STEEPS[n] ?? 1;

/** In the order they are packed (the first is the most significant). */
const FIELDS: readonly Field[] = [
	{
		size: 33,
		encode: (p) => half(10).encode(p.tilt),
		decode: (n, p) => (p.tilt = half(10).decode(n))
	},
	{
		size: 4,
		encode: (p) => GRAINS.indexOf(p.grain),
		decode: (n, p) => (p.grain = GRAINS[n] ?? 'smooth')
	},
	{
		size: 19951,
		encode: (p) => shifted(50).encode(p.density),
		decode: (n, p) => (p.density = n + 50)
	},
	{ size: 1991, encode: (p) => shifted(10).encode(p.low), decode: (n, p) => (p.low = n + 10) },
	{ size: 19851, encode: (p) => shifted(150).encode(p.high), decode: (n, p) => (p.high = n + 150) },
	{ size: 3, encode: (p) => p.steep, decode: (n, p) => (p.steep = steepAt(n)) },
	{
		size: 73,
		encode: (p) => half(18).encode(p.bass),
		decode: (n, p) => (p.bass = half(18).decode(n))
	},
	{
		size: 73,
		encode: (p) => half(18).encode(p.mid),
		decode: (n, p) => (p.mid = half(18).decode(n))
	},
	{
		size: 73,
		encode: (p) => half(18).encode(p.treble),
		decode: (n, p) => (p.treble = half(18).decode(n))
	},
	{ size: 7851, encode: (p) => shifted(150).encode(p.midF), decode: (n, p) => (p.midF = n + 150) },
	{
		size: 58,
		encode: (p) => Math.round((p.midQ - 0.3) * 10),
		decode: (n, p) => (p.midQ = Math.round((n / 10 + 0.3) * 10) / 10)
	},
	{ size: 101, encode: (p) => p.width, decode: (n, p) => (p.width = n) },
	{ size: 101, encode: (p) => p.space, decode: (n, p) => (p.space = n) },
	{ size: 101, encode: (p) => p.warmth, decode: (n, p) => (p.warmth = n) },
	{ size: 14, encode: (p) => p.bits - 3, decode: (n, p) => (p.bits = n + 3) },
	{ size: 24, encode: (p) => p.hold - 1, decode: (n, p) => (p.hold = n + 1) },
	{ size: 81, encode: (p) => p.level - 20, decode: (n, p) => (p.level = n + 20) }
];

function checkChar(body: string): string {
	let sum = 7;
	for (const char of body) sum = (sum * 31 + ALPHABET.indexOf(char)) % 32;
	return ALPHABET.charAt(sum);
}

/** The code of these settings. */
export function codeOf(params: SoundParams): string {
	let big = 0n;
	for (const field of FIELDS) {
		const n = Math.max(0, Math.min(field.size - 1, Math.round(field.encode(params)) || 0));
		big = big * BigInt(field.size) + BigInt(n);
	}
	let body = '';
	for (let i = 0; i < BODY; i++) {
		body = ALPHABET.charAt(Number(big & 31n)) + body;
		big >>= 5n;
	}
	const t = body + checkChar(body);
	return `${PREFIX}-${t.slice(0, 6)}-${t.slice(6, 11)}-${t.slice(11, 16)}-${t.slice(16, 21)}-${t.slice(21)}`;
}

const FIND = /AGN1[-\s_]*((?:[0-9A-HJKMNP-TV-Z][-\s_]*){26})/;

/**
 * The settings in a code, or in any text that holds one (a pasted line, a file name); null when there is none or it
 * has a typo. Lower case, O for 0 and I or L for 1 are forgiven.
 */
export function codeRead(text: string): SoundParams | null {
	const match = FIND.exec(text.toUpperCase().replace(/[OIL]/g, (c) => (c === 'O' ? '0' : '1')));
	if (!match?.[1]) return null;
	const chars = match[1].replace(/[-\s_]/g, '');
	const body = chars.slice(0, BODY);
	if (checkChar(body) !== chars.charAt(BODY)) return null;
	let big = 0n;
	for (const char of body) big = (big << 5n) | BigInt(ALPHABET.indexOf(char));
	// every field is decoded below; the defaults only give the object its shape
	const params: SoundParams = { ...DEFAULTS };
	for (let i = FIELDS.length - 1; i >= 0; i--) {
		const field = FIELDS[i];
		if (!field) continue;
		const size = BigInt(field.size);
		field.decode(Number(big % size), params);
		big /= size;
	}
	return big === 0n ? params : null;
}
