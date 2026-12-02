/* The collector's words and numbers: what systeminformation says, tidied the way people say it (short brand names, no
 * ® or ™, no placeholder text that a maker left in the firmware), and sizes, clocks and memory written for reading.
 * The same rules as the released app's collect.js. */
import { isRecord } from '../base/index.js';

/** a value read from systeminformation: a record, '' / 0 / false / [] when it isn't the expected kind */
export const rec = (v: unknown): Record<string, unknown> => (isRecord(v) ? v : {});
export const list = (v: unknown): Record<string, unknown>[] =>
	Array.isArray(v) ? v.filter(isRecord) : [];
export const str = (v: unknown): string =>
	typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '';
export const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
export const yes = (v: unknown): boolean => v === true;

/** Short brand names, the way people say them. */
const SHORT: readonly (readonly [RegExp, string])[] = [
	[/micro-star international( co\.?,? ?ltd\.?)?/i, 'MSI'],
	[/asustek computer( inc\.?)?/i, 'ASUS'],
	[/gigabyte technology( co\.?,? ?ltd\.?)?/i, 'GIGABYTE'],
	[/american megatrends( international)?(,? llc\.?)?/i, 'AMI'],
	[/hewlett[- ]packard( company)?/i, 'HP'],
	[/dell inc\.?/i, 'Dell'],
	[/lenovo( group)?( ltd\.?)?/i, 'Lenovo'],
	[/asrock( incorporation)?/i, 'ASRock'],
	[/intel corporation/i, 'Intel'],
	[/advanced micro devices,? inc\.?/i, 'AMD'],
	[/nvidia corporation/i, 'NVIDIA'],
	[/realtek semiconductor corp\.?/i, 'Realtek'],
	[/microsoft corporation/i, 'Microsoft'],
	[/^wdc\b/i, 'WD'],
	[/,? (inc|llc|ltd|corp|co)\.?$/i, '']
];

/** the brand names shortened, extra spaces gone */
export function shorten(v: unknown): string {
	let s = str(v).trim();
	for (const [re, to] of SHORT) s = s.replace(re, to);
	return s.replace(/\s{2,}/g, ' ').trim();
}

/** a name for a heading: shortened, no ®/™/(R)/(TM), no " CPU @ 3.60GHz" tail */
export const clean = (v: unknown): string =>
	shorten(v)
		.replace(/\((R|TM|tm|r)\)|®|™/g, '')
		.replace(/\s+CPU\s+@.*$/i, '')
		.replace(/\s{2,}/g, ' ')
		.trim();

/** what firmware says when it says nothing: "To be filled by O.E.M.", "Default string", "System Product Name", "0x0000"… */
export const junk = (v: unknown): boolean =>
	!str(v).trim() ||
	/^(to be filled( by o\.?e\.?m\.?)?|default string|system (product( name)?|manufacturer|version)|o\.?e\.?m\.?|not (applicable|specified)|none|unknown|ata|0x0+|n\/a|-)$/i.test(
		str(v).trim()
	);

/** the value shortened, or '' when it is junk */
export const val = (v: unknown): string => (junk(v) ? '' : shorten(v));

const GB = 1073741824;

/** a disk or volume size in decimal units, as drives are sold (1 TB, 512 GB, 300 MB) */
export function size(b: number): string {
	if (b >= 1e12 * 0.98) return `${(b / 1e12).toFixed(1).replace(/\.0$/, '')} TB`;
	if (b >= 1e9 * 0.98) return `${Math.round(b / 1e9)} GB`;
	return `${Math.round(b / 1e6)} MB`;
}

/** a processor cache: KB below 1 MiB (the released app rounded 256 KB to "0 MB"), otherwise as size() */
export const cache = (b: number): string => (b < 1048576 ? `${Math.round(b / 1024)} KB` : size(b));

/** memory in binary GB: 16 GB, 7.6 GB; '' for nothing */
export const ram = (b: number): string =>
	b ? `${b / GB >= 10 ? Math.round(b / GB) : Math.round((b / GB) * 10) / 10} GB` : '';

/** a clock in MHz: "1800 MHz" or "1.8 GHz" */
export const mhz = (n: number): string =>
	n ? (n >= 1000 ? `${(n / 1000).toFixed(2).replace(/0$/, '')} GHz` : `${n} MHz`) : '';

/** a clock already in GHz: "3.6 GHz", "4.25 GHz" */
export const ghz = (n: number): string => (n ? `${n.toFixed(2).replace(/0$/, '')} GHz` : '');

/** JEDEC maker codes some memory reports instead of a name (both byte orders) */
const JEDEC: Readonly<Record<string, string>> = {
	'80CE': 'Samsung',
	CE00: 'Samsung',
	'80AD': 'SK hynix',
	AD00: 'SK hynix',
	'802C': 'Micron',
	'2C00': 'Micron',
	'0198': 'Kingston',
	'9801': 'Kingston',
	'029E': 'Corsair',
	'9E02': 'Corsair',
	'04CD': 'G.Skill',
	CD04: 'G.Skill',
	'859B': 'Crucial',
	'9B85': 'Crucial',
	'04EF': 'TeamGroup',
	EF04: 'TeamGroup',
	'04CB': 'ADATA',
	CB04: 'ADATA',
	'8502': 'Patriot',
	'0502': 'Patriot'
};

/** a memory stick's maker: its JEDEC code read as a name, or the name it gives */
export function ramMaker(v: unknown): string {
	const m = val(v);
	const k = m.replace(/^0x/i, '').toUpperCase().slice(0, 4);
	return JEDEC[k] ?? m;
}
