// The `scan` answer: what a host read of the device it runs on. Both collectors (the desktop main process with
// systeminformation, Android's Java) send this shape, as the released app's did, so a report is the same JSON on every
// system. The desktop side imports these types type-only (docs/host-bridge.md). Serial numbers and MAC addresses are
// never in it.
import { asString, isRecord } from '@agoldenhub/types';

/** how much detail: 1 General, 2 Detailed, 3 Highly detailed (Minimal is the page's own summary, not a level here) */
export type Detail = 1 | 2 | 3;

/** one line of a part: label, value, from which detail level it shows */
export type Field = readonly [label: string, value: string, detail: Detail];

/** the 24×24 line drawings a section can have (components/report/icons.ts) */
export const ICON_NAMES = [
	'system',
	'cpu',
	'gpu',
	'ram',
	'board',
	'disk',
	'display',
	'net',
	'audio',
	'battery',
	'usb',
	'bt',
	'os',
	'android',
	'camera',
	'sensor',
	'media',
	'phone',
	'tv'
] as const;
export type IconName = (typeof ICON_NAMES)[number];

/** one part: a processor, a memory stick, a screen… */
export interface Part {
	readonly name: string;
	/** its maker as the hardware reports it ('' when unknown) */
	readonly vendor: string;
	/** from which detail level the part itself shows */
	readonly detail: Detail;
	readonly fields: readonly Field[];
}

export interface Section {
	/** 'system', 'cpu', 'gpu', 'ram', 'board', 'storage', 'display', 'net', 'os', 'android', 'root'… */
	readonly id: string;
	/** its heading, in English (the collectors' words) */
	readonly title: string;
	readonly icon: IconName;
	readonly parts: readonly Part[];
}

export interface Device {
	/** the computer's or phone's name */
	readonly name: string;
	/** 'Windows PC', 'Windows laptop', 'Linux PC', 'Android phone', 'Android TV'… */
	readonly kind: string;
	readonly os: string;
	readonly maker: string;
	readonly model: string;
}

export interface Report {
	readonly device: Device;
	readonly sections: readonly Section[];
}

const detailOf = (v: unknown): Detail => (v === 2 || v === 3 ? v : 1);

const iconOf = (v: unknown): IconName => ICON_NAMES.find((name) => name === v) ?? 'system';

function fieldOf(v: unknown): Field | null {
	if (!Array.isArray(v)) return null;
	const row: readonly unknown[] = v;
	const [label, value, detail] = row;
	if (typeof label !== 'string' || !label) return null;
	const text = typeof value === 'number' ? String(value) : asString(value);
	return text ? [label, text, detailOf(detail)] : null;
}

function partOf(v: unknown): Part | null {
	if (!isRecord(v)) return null;
	const name = asString(v.name).trim();
	if (!name) return null;
	const fields = Array.isArray(v.fields)
		? v.fields.map(fieldOf).filter((f): f is Field => f !== null)
		: [];
	// the released collectors call the part's level `lvl`
	return { name, vendor: asString(v.vendor), detail: detailOf(v.lvl), fields };
}

function sectionOf(v: unknown): Section | null {
	if (!isRecord(v)) return null;
	const id = asString(v.id);
	const parts = Array.isArray(v.items)
		? v.items.map(partOf).filter((p): p is Part => p !== null)
		: [];
	if (!id || !parts.length) return null;
	return { id, title: asString(v.title, id), icon: iconOf(v.icon), parts };
}

/**
 * Reads a host's `scan` answer (`{ device, sections: [{ id, title, icon, items: [{ name, vendor, lvl, fields:
 * [[label, value, lvl]] }] }] }`). Parts without a name, fields without a value and empty sections are dropped; null
 * when it isn't a report at all.
 */
export function parseReport(v: unknown): Report | null {
	if (!isRecord(v) || !Array.isArray(v.sections)) return null;
	const d = isRecord(v.device) ? v.device : {};
	return {
		device: {
			name: asString(d.name),
			kind: asString(d.kind),
			os: asString(d.os),
			maker: asString(d.maker),
			model: asString(d.model)
		},
		sections: v.sections.map(sectionOf).filter((s): s is Section => s !== null)
	};
}

/** What a collector sends: the wire shape (`items`, `lvl`), which parseReport turns into a Report. */
export interface WireReport {
	device: { name: string; kind: string; os: string; maker: string; model: string };
	sections: {
		id: string;
		title: string;
		icon: IconName;
		items: { name: string; vendor: string; lvl: Detail; fields: [string, string, Detail][] }[];
	}[];
}
