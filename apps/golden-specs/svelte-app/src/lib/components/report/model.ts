// The report's logic: what each level shows, the Minimal summary, which maker a part is from and where its link goes.
// Pure: the report and the level come in, a result goes out.
import type { Device, IconName, Part, Report, Section } from '#lib/contract/index.js';
import {
	COMPANY_WORDS,
	type Level,
	MAKERS,
	type Maker,
	NOT_A_PART,
	PLAIN_DESKTOP
} from './presets.js';

/** the parts a level shows, each with the fields of that level; sections left with nothing are dropped (General…) */
export function visibleSections(report: Report, level: Level): Section[] {
	return report.sections
		.map((s) => ({
			...s,
			parts: s.parts
				.filter((p) => p.detail <= level)
				.map((p) => ({ ...p, fields: p.fields.filter((f) => f[2] <= level) }))
		}))
		.filter((s) => s.parts.length > 0);
}

/** the parts of a section, by its id (none when it isn't there) */
const partsOf = (r: Report, id: string): readonly Part[] =>
	r.sections.find((s) => s.id === id)?.parts ?? [];

/** the first of these fields that has a value */
function field(part: Part | undefined, ...labels: string[]): string {
	if (!part) return '';
	for (const label of labels) {
		const f = part.fields.find((x) => x[0] === label);
		if (f?.[1]) return f[1];
	}
	return '';
}

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);

/** "5120x1440 @ 240 Hz (32:9 super ultrawide)" from the main screen's resolution and refresh rate */
function screenLine(main: Part | undefined): string {
	const m = /(\d{3,5})\s*[×x]\s*(\d{3,5})/.exec(field(main, 'Resolution'));
	if (!m) return '';
	const w = Number(m[1]);
	const h = Number(m[2]);
	const aspect = Math.max(w, h) / Math.min(w, h);
	const d = gcd(w, h);
	const ratio =
		aspect >= 3.4
			? '32:9 super ultrawide'
			: aspect >= 2.3 && aspect < 2.45 && w > h
				? '21:9 ultrawide'
				: w / d <= 32 && h / d <= 32
					? `${w / d}:${h / d}`
					: '';
	const hz = /(\d+(?:\.\d+)?)\s*Hz/.exec(field(main, 'Refresh rate'));
	return `${w}x${h}${hz ? ` @ ${hz[1] ?? ''} Hz` : ''}${ratio ? ` (${ratio})` : ''}`;
}

/** the operating system's line: "Windows 11 Pro (build 26300)", "Android 15" */
function osLine(r: Report): string {
	const os = partsOf(r, 'os')[0];
	let text = os ? os.name : r.device.os;
	const build = /build\s*(\d+)/i.exec(field(os, 'Version'));
	if (build?.[1] && !text.includes(build[1])) text += ` (build ${build[1]})`;
	if (os && !/windows/i.test(text)) {
		const v = field(os, 'Version', 'Android version');
		if (v && !text.includes(v)) text += ` ${v}`;
	}
	return text;
}

/** "CPU: AMD Ryzen 9 9950X3D (16 cores / 32 threads)" */
function cpuLine(cpu: Part): string {
	const ct = field(cpu, 'Cores / threads', 'Cores');
	const cores = /(\d+)\s*cores?/i.exec(ct);
	const threads = /(\d+)\s*threads?/i.exec(ct);
	const name = cpu.name
		.replace(/\((R|TM)\)/gi, '')
		.replace(/\s+\d+-Core Processor$|\s+Processor$|\s+CPU$/i, '')
		.replace(/\s+/g, ' ')
		.trim();
	const count = cores?.[1]
		? ` (${cores[1]} cores${threads?.[1] ? ` / ${threads[1]} threads` : ''})`
		: '';
	return `CPU: ${name}${count}`;
}

const integrated = (g: Part): boolean =>
	/radeon\(tm\) graphics$|radeon graphics$|uhd graphics|iris|intel\(r\) graphics|vega \d+ graphics/i.test(
		g.name.trim()
	) || /\(shared\)/.test(field(g, 'Video memory'));

/** "GPU: NVIDIA GeForce RTX 5090 32 GB (AMD integrated graphics also present)" */
function gpuLine(gpus: readonly Part[]): string {
	const main = gpus.find((g) => !integrated(g)) ?? gpus[0];
	if (!main) return '';
	const vram = field(main, 'Video memory').replace(/\s*\(shared\)/, '');
	const also = gpus
		.filter((g) => g !== main)
		.map((g) => {
			if (!integrated(g)) return g.name.trim();
			const both = g.name + g.vendor;
			const maker = /amd|radeon/i.test(both) ? 'AMD' : /intel/i.test(both) ? 'Intel' : '';
			return `${maker} integrated graphics`.trim();
		});
	return `GPU: ${main.name}${vram && !vram.startsWith('0') ? ` ${vram}` : ''}${also.length ? ` (${also.join(', ')} also present)` : ''}`;
}

/** "RAM: 64 GB Corsair DDR5-6400 (2x32 GB)" */
function ramLine(mem: readonly Part[]): string {
	const all = mem[0];
	if (!all) return '';
	const installed = field(all, 'Installed') || (/^[\d.]+ ?[GM]B/.exec(all.name)?.[0] ?? '');
	const type =
		/(LPDDR\d\w*|DDR\d)/i.exec(`${all.name} ${mem.map((m) => field(m, 'Type')).join(' ')}`)?.[0] ??
		'';
	const speed = /(\d{3,5})\s*MT\/s/.exec(field(all, 'Speed'))?.[1];
	const maker = mem.slice(1).find((m) => m.vendor)?.vendor ?? '';
	const sticks = /(\d+)\s*×\s*(.+?)(\s*\(|$)/.exec(field(all, 'Sticks'));
	const kind = type
		? type.toUpperCase() + (speed ? `-${speed}` : '')
		: speed
			? `${speed} MT/s`
			: '';
	const parts = [installed, maker, kind].filter(Boolean).join(' ');
	return `RAM: ${parts}${sticks?.[1] && sticks[2] ? ` (${sticks[1]}x${sticks[2]})` : ''}`;
}

/** "Motherboard: MSI MAG X870 Tomahawk WiFi, BIOS 1.A0" (PCs only) */
function boardLine(board: Part, device: Device): string {
	if (!device.kind || !/pc|laptop|mac|linux/i.test(device.kind)) return '';
	const bios = field(board, 'BIOS').trim().split(/\s+/).pop() ?? '';
	const nice = board.name
		.replace(/^ASUSTeK( COMPUTER INC\.?)?/i, 'ASUS')
		.replace(/^Micro-Star International Co\.?,? ?Ltd\.?/i, 'MSI')
		.replace(/^Gigabyte Technology Co\.?,? ?Ltd\.?/i, 'Gigabyte')
		.split(' ')
		.map((w) =>
			/^WI-?FI$/i.test(w)
				? 'WiFi'
				: /^[A-Z]{4,}$/.test(w) && !/^(ASUS|AORUS|ASROCK)$/.test(w)
					? (w[0] ?? '') + w.slice(1).toLowerCase()
					: w
		)
		.join(' ');
	return `Motherboard: ${nice}${bios ? `, BIOS ${bios}` : ''}`;
}

/**
 * Minimal: the whole machine in a few lines, the way you'd paste it into a forum post or a chat.
 *   Windows 11 Pro (build 26300), 5120x1440 @ 240 Hz (32:9 super ultrawide)
 *   CPU: AMD Ryzen 9 9950X3D (16 cores / 32 threads) …
 */
export function minimalLines(r: Report): string[] {
	const out: string[] = [];
	// the device itself, when it isn't just "Desktop PC" (phones, laptops, TVs)
	const sys = partsOf(r, 'system')[0];
	if (sys && !PLAIN_DESKTOP.test(sys.name) && !/windows pc/i.test(r.device.kind))
		out.push(sys.name);
	const displays = partsOf(r, 'display');
	const main = displays.find((d) => /yes/i.test(field(d, 'Main display'))) ?? displays[0];
	const first = [osLine(r), screenLine(main)].filter(Boolean).join(', ');
	if (first) out.push(first);
	const cpu = partsOf(r, 'cpu')[0];
	if (cpu) out.push(cpuLine(cpu));
	const gpu = gpuLine(partsOf(r, 'gpu'));
	if (gpu) out.push(gpu);
	const ram = ramLine(partsOf(r, 'ram'));
	if (ram) out.push(ram);
	const board = partsOf(r, 'board')[0];
	const boardText = board ? boardLine(board, r.device) : '';
	if (boardText) out.push(boardText);
	return out;
}

/** the part's maker, from its vendor first, then from its own name */
export function makerOf(vendor: string, name: string): Maker | null {
	for (const s of [vendor, name]) {
		if (!s) continue;
		const found = MAKERS.find((m) => m.match.test(s));
		if (found) return found;
	}
	return null;
}

export interface PartLink {
	/** where the link goes */
	readonly url: string;
	/** the maker's name, '' when it isn't known (then the link is a plain web search) */
	readonly maker: string;
	/** the maker's home page, '' when it isn't known */
	readonly home: string;
}

/**
 * A link that lands straight on the part's page on its maker's site (DuckDuckGo's "first result" jump, kept to that
 * site); a plain DuckDuckGo search when the maker isn't known.
 */
export function partLink(part: Pick<Part, 'name' | 'vendor'>): PartLink {
	const m = makerOf(part.vendor, part.name);
	const q = part.name
		.replace(/Micro-Star International/i, 'MSI')
		.replace(/ASUSTeK Computer/i, 'ASUS')
		.replace(COMPANY_WORDS, '')
		.replace(/\s{2,}/g, ' ')
		.trim();
	if (!m) return { url: `https://duckduckgo.com/?q=${encodeURIComponent(q)}`, maker: '', home: '' };
	return {
		url: `https://duckduckgo.com/?q=${encodeURIComponent(`\\${q} site:${m.domain}`)}`,
		maker: m.name,
		home: `https://www.${m.domain.replace(/^www\./, '')}`
	};
}

/** is the part worth a link? Not totals and summaries, not the operating system (unless Windows or Android) */
export function linkable(sectionId: string, part: Pick<Part, 'name'>): boolean {
	if (sectionId === 'os') return /windows|android/i.test(part.name);
	return !NOT_A_PART.test(part.name);
}

/** what changed in the hardware: the General parts' names, section by section (auto-save compares it) */
export const fingerprint = (r: Report): string =>
	r.sections
		.map(
			(s) =>
				`${s.id}:${s.parts
					.filter((p) => p.detail === 1)
					.map((p) => p.name)
					.join('|')}`
		)
		.join('/');

/** the drawing for the device as a whole */
export const deviceIcon = (kind: string): IconName =>
	/tv/i.test(kind) ? 'tv' : /android|phone|tablet/i.test(kind) ? 'phone' : 'system';

/** the line under the device's name: kind · system · maker model */
export const deviceLine = (d: Device): string =>
	[d.kind, d.os, [d.maker, d.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
