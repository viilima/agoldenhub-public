/* The `scan` answer: what this computer is made of, read with systeminformation, in the shape every aGoldenSpecs host
 * sends (WireReport, apps/golden-specs/svelte-app/src/lib/contract/report.ts). The released app's collect.js, rule for
 * rule: each systeminformation call on its own with a time limit (a slow one gives its empty answer, the others go on),
 * placeholder values dropped, brand names shortened, virtual adapters and hubs left out. Serial numbers, UUIDs and MAC
 * addresses are never read into it.
 * Detail levels: 1 General, 2 Detailed, 3 Highly detailed. */
import os from 'node:os';
import * as si from 'systeminformation';
import type { WireReport } from '@agoldenhub/golden-specs-svelte-app/contract';
import {
	cache,
	clean,
	ghz,
	list,
	mhz,
	num,
	ram,
	ramMaker,
	rec,
	size,
	str,
	val,
	yes
} from './words.js';

type Detail = 1 | 2 | 3;
type Field = [string, string, Detail];
type Item = WireReport['sections'][number]['items'][number];
type Section = WireReport['sections'][number];

/** the systeminformation calls the collector makes; each answer is `unknown` until read */
export type SiCall =
	| 'cpu'
	| 'cpuCurrentSpeed'
	| 'mem'
	| 'memLayout'
	| 'graphics'
	| 'system'
	| 'baseboard'
	| 'chassis'
	| 'bios'
	| 'diskLayout'
	| 'fsSize'
	| 'osInfo'
	| 'networkInterfaces'
	| 'wifiInterfaces'
	| 'audio'
	| 'battery'
	| 'usb'
	| 'bluetoothDevices';
export type Source = Record<SiCall, () => Promise<unknown>>;

/** systeminformation itself */
export const siSource: Source = {
	cpu: () => si.cpu(),
	cpuCurrentSpeed: () => si.cpuCurrentSpeed(),
	mem: () => si.mem(),
	memLayout: () => si.memLayout(),
	graphics: () => si.graphics(),
	system: () => si.system(),
	baseboard: () => si.baseboard(),
	chassis: () => si.chassis(),
	bios: () => si.bios(),
	diskLayout: () => si.diskLayout(),
	fsSize: () => si.fsSize(),
	osInfo: () => si.osInfo(),
	networkInterfaces: () => si.networkInterfaces(),
	wifiInterfaces: () => si.wifiInterfaces(),
	audio: () => si.audio(),
	battery: () => si.battery(),
	usb: () => si.usb(),
	bluetoothDevices: () => si.bluetoothDevices()
};

/** what the collector reads from Node itself */
export interface Machine {
	platform: NodeJS.Platform;
	arch: string;
	hostname: () => string;
	type: () => string;
	/** seconds since start-up */
	uptime: () => number;
}
export const thisMachine: Machine = {
	platform: process.platform,
	arch: os.arch(),
	hostname: () => os.hostname(),
	type: () => os.type(),
	uptime: () => os.uptime()
};

/** each call's time limit in ms (some are slow on Windows: WMI, PowerShell) */
export const LIMITS: Readonly<Record<SiCall, number>> = {
	cpu: 15000,
	cpuCurrentSpeed: 8000,
	mem: 8000,
	memLayout: 20000,
	graphics: 25000,
	system: 15000,
	baseboard: 15000,
	chassis: 15000,
	bios: 15000,
	diskLayout: 25000,
	fsSize: 15000,
	osInfo: 15000,
	networkInterfaces: 15000,
	wifiInterfaces: 15000,
	audio: 20000,
	battery: 10000,
	usb: 20000,
	bluetoothDevices: 15000
};

/** One call's answer, or `undefined` when it failed or ran out of time (the readers below make that empty). */
function get(fn: () => Promise<unknown>, ms: number): Promise<unknown> {
	let timer: NodeJS.Timeout | undefined;
	const late = new Promise<undefined>((resolve) => {
		timer = setTimeout(() => {
			resolve(undefined);
		}, ms);
	});
	const answer = Promise.resolve()
		.then(fn)
		.catch(() => undefined);
	return Promise.race([answer, late]).finally(() => {
		clearTimeout(timer);
	});
}

/** a field, or null when it has no value (the released `F`) */
const F = (label: string, value: string | number, detail: Detail = 1): Field | null =>
	value === '' ? null : [label, String(value), detail];

/** a part: its name tidied ("Intel Intel Core" → "Intel Core"), its maker shortened, the empty fields dropped */
const item = (name: unknown, vendor: unknown, fields: (Field | null)[], lvl: Detail = 1): Item => ({
	name:
		clean(name)
			.replace(/^(\S+) \1\b/i, '$1')
			.trim() || 'Unknown',
	vendor: val(vendor),
	lvl,
	fields: fields.filter((f): f is Field => f !== null)
});

const joined = (parts: string[], sep = ' '): string => parts.filter(Boolean).join(sep);

/** "3 days 4 h" or "5 h 12 min" */
function upFor(seconds: number): string {
	const h = Math.floor(seconds / 3600);
	return h >= 24
		? `${Math.floor(h / 24)} days ${h % 24} h`
		: `${h} h ${Math.floor((seconds % 3600) / 60)} min`;
}

const VIRTUAL_GPU = /basic (display|render)|remote display|virtual|parsec|meta virtual/i;
const VIRTUAL_NIC =
	/loopback|vethernet|vmware|virtualbox|hyper-v|tap|tun|bluetooth|wan miniport|zerotier|tailscale|npcap|docker|^br-|\bveth|virbr|vnet\d|waydroid|lxc|lxd|podman/i;
/** volumes that aren't a drive of this machine: in memory, images, overlays, network shares (Linux mounts these by the
 * dozen, some with the user's name in their path) */
const NOT_A_DRIVE =
	/^(overlay|tmpfs|devtmpfs|ramfs|squashfs|efivarfs|fuse\..*|fuse|cifs|smb.*|nfs.*|9p|autofs)$/i;
const VIRTUAL_AUDIO = /virtual|steam streaming|nvidia broadcast|voicemeeter|vb-audio/i;
const USB_PLUMBING =
	/root hub|host controller|generic usb hub|usb hub|composite device|^usb input device$|unknown/i;
const PORTABLE = /notebook|laptop|portable|convertible|tablet/i;
const CPU_SETS = /^(sse4_2|avx|avx2|avx512f|aes|sha_ni|fma)$/i;

/** Reads the machine. Takes up to the longest time limit (25 s) when a call hangs; never rejects. */
export async function collect(
	source: Source = siSource,
	machine: Machine = thisMachine
): Promise<WireReport> {
	const names = Object.keys(LIMITS) as SiCall[];
	const answers = await Promise.all(names.map((n) => get(source[n], LIMITS[n])));
	const raw = Object.fromEntries(names.map((n, i) => [n, answers[i]])) as Record<SiCall, unknown>;

	const cpu = rec(raw.cpu);
	const speed = rec(raw.cpuCurrentSpeed);
	const mem = rec(raw.mem);
	const gfx = rec(raw.graphics);
	const sys = rec(raw.system);
	const board = rec(raw.baseboard);
	const chassis = rec(raw.chassis);
	const bios = rec(raw.bios);
	const osi = rec(raw.osInfo);
	const bat = rec(raw.battery);

	const S: Section[] = [];
	const add = (id: string, title: string, icon: Section['icon'], items: Item[]): void => {
		if (items.length) S.push({ id, title, icon, items });
	};

	/* ---- system */
	const isLaptop = yes(bat.hasBattery) || PORTABLE.test(str(chassis.type));
	const sysName = joined([val(sys.manufacturer), val(sys.model)]);
	add('system', 'System', 'system', [
		item(sysName || (isLaptop ? 'Laptop' : 'Desktop PC'), sys.manufacturer, [
			F('Type', val(chassis.type) || (isLaptop ? 'Laptop' : 'Desktop'), 1),
			F('Model', val(sys.model), 2),
			F('Version', val(sys.version), 3),
			F('SKU', val(sys.sku), 3),
			F(
				'Virtual machine',
				yes(sys.virtual) ? `Yes${str(sys.virtualHost) ? ` (${str(sys.virtualHost)})` : ''}` : '',
				2
			)
		])
	]);

	/* ---- processor */
	if (str(cpu.brand)) {
		const name = clean(
			`${str(cpu.manufacturer)} ${str(cpu.brand)}`
				.trim()
				.replace(/^(Intel|AMD)\s+(Intel|AMD)\b/i, '$1')
		);
		const perf = num(cpu.performanceCores);
		const eff = num(cpu.efficiencyCores);
		const physical = num(cpu.physicalCores);
		const hybrid = perf > 0 && eff > 0 && perf !== physical;
		const c = rec(cpu.cache);
		const base = num(cpu.speed);
		const max = num(cpu.speedMax);
		const flags = str(cpu.flags)
			.split(/\s+/)
			.filter((f) => CPU_SETS.test(f))
			.map((f) => f.toUpperCase().replace('_', '.'));
		add('cpu', 'Processor', 'cpu', [
			item(name, cpu.manufacturer, [
				F('Cores / threads', `${physical || '?'} cores · ${num(cpu.cores) || '?'} threads`, 1),
				F('Core types', hybrid ? `${perf} performance + ${eff} efficient` : '', 2),
				F('Base clock', ghz(base), 1),
				F('Max boost', max > base ? ghz(max) : '', 1),
				F('Current clock', num(speed.avg) ? `${ghz(num(speed.avg))} (average)` : '', 3),
				F('L2 cache', num(c.l2) ? cache(num(c.l2)) : '', 2),
				F('L3 cache', num(c.l3) ? cache(num(c.l3)) : '', 2),
				F('L1 cache', num(c.l1d) ? `${Math.round((num(c.l1d) + num(c.l1i)) / 1024)} KB` : '', 3),
				F('Socket', val(cpu.socket), 2),
				F('Architecture', machine.arch === 'x64' ? 'x86-64' : machine.arch, 2),
				F('Virtualization', yes(cpu.virtualization) ? 'Supported' : '', 3),
				F(
					'Family / model / stepping',
					joined([str(cpu.family), str(cpu.model), str(cpu.stepping)], ' / '),
					3
				),
				F('Instruction sets', flags.join(', '), 3)
			])
		]);
	}

	/* ---- graphics */
	const gpus = list(gfx.controllers).filter((g) => str(g.model) && !VIRTUAL_GPU.test(str(g.model)));
	add(
		'gpu',
		'Graphics',
		'gpu',
		gpus.map((g) => {
			const vram = num(g.memoryTotal) || num(g.vram);
			const sub = val(g.subVendor);
			return item(g.model, g.vendor, [
				F(
					'Video memory',
					vram
						? `${vram >= 1024 ? `${Math.round(vram / 1024)} GB` : `${vram} MB`}${yes(g.vramDynamic) ? ' (shared)' : ''}`
						: '',
					1
				),
				F('Made by', sub && sub !== val(g.vendor) ? sub : '', 2),
				F('Driver', val(g.driverVersion), 2),
				F('Bus', val(g.bus), 3),
				F('Core clock', mhz(num(g.clockCore)), 3),
				F('Memory clock', mhz(num(g.clockMemory)), 3),
				F('Temperature', num(g.temperatureGpu) ? `${Math.round(num(g.temperatureGpu))} °C` : '', 3)
			]);
		})
	);

	/* ---- memory */
	const sticks = list(raw.memLayout).filter((m) => num(m.size) > 0);
	const type = sticks.map((m) => val(m.type)).find(Boolean) ?? '';
	const clock = Math.max(0, ...sticks.map((m) => num(m.clockSpeed)));
	const total = num(mem.total);
	const first = sticks[0];
	const memItems: Item[] = [
		item(`${ram(total)}${type ? ` ${type}` : ''} memory`, '', [
			F('Installed', ram(sticks.reduce((a, m) => a + num(m.size), 0) || total), 1),
			F('Usable', ram(total), 2),
			F('Speed', clock ? `${clock} MT/s` : '', 1),
			F(
				'Sticks',
				first
					? `${sticks.length} × ${ram(num(first.size))}${new Set(sticks.map((m) => num(m.size))).size > 1 ? ' (mixed sizes)' : ''}`
					: '',
				1
			),
			F('Slots', num(board.memSlots) ? `${sticks.length} of ${num(board.memSlots)} used` : '', 2),
			F('Max supported', ram(num(board.memMax)), 3),
			F('In use right now', num(mem.active) ? `${ram(num(mem.active))} of ${ram(total)}` : '', 3)
		])
	];
	sticks.forEach((m, i) => {
		const maker = ramMaker(m.manufacturer);
		const part = val(m.partNum);
		memItems.push(
			item(
				part || joined([maker, ram(num(m.size)), val(m.type)]),
				maker,
				[
					F('Size', ram(num(m.size)), 2),
					F('Slot', val(m.bank) || `#${i + 1}`, 2),
					F('Type', joined([val(m.type), val(m.formFactor)]), 2),
					F('Speed', num(m.clockSpeed) ? `${num(m.clockSpeed)} MT/s` : '', 2),
					F('Maker', maker, 2),
					F('Voltage', num(m.voltageConfigured) ? `${num(m.voltageConfigured)} V` : '', 3),
					F('ECC', yes(m.ecc) ? 'Yes' : '', 3)
				],
				2
			)
		);
	});
	// nothing known about memory at all: no section (the released app showed a bare "memory" part)
	if (total || sticks.length) add('ram', 'Memory', 'ram', memItems);

	/* ---- motherboard */
	if (val(board.model) || val(board.manufacturer)) {
		const uefi = osi.uefi;
		add('board', 'Motherboard', 'board', [
			item(joined([val(board.manufacturer), val(board.model)]), board.manufacturer, [
				F('Model', val(board.model), 1),
				F('Revision', val(board.version), 3),
				F('BIOS', joined([val(bios.vendor), val(bios.version)]), 2),
				F('BIOS date', val(bios.releaseDate), 2),
				F('Firmware', uefi === true ? 'UEFI' : uefi === false ? 'Legacy BIOS' : '', 3),
				F('Memory slots', num(board.memSlots) || '', 3)
			])
		]);
	}

	/* ---- storage: the drives, then each volume over 1 GB */
	const drives = list(raw.diskLayout)
		.filter((d) => num(d.size) > 0)
		.map((d) => {
			const kind = str(d.type);
			const t =
				kind === 'NVMe' || /nvme/i.test(str(d.interfaceType))
					? 'NVMe SSD'
					: kind === 'SSD'
						? 'SSD'
						: kind === 'HD'
							? 'Hard drive'
							: val(kind);
			const smart = val(d.smartStatus);
			return item(val(d.name) || t, d.vendor, [
				F('Capacity', size(num(d.size)), 1),
				F('Type', t, 1),
				F('Connection', val(d.interfaceType), 2),
				F(
					'Health (SMART)',
					smart && smart !== 'unknown' ? `${smart.charAt(0).toUpperCase()}${smart.slice(1)}` : '',
					2
				),
				F('Firmware', val(d.firmwareRevision), 3),
				F('Temperature', num(d.temperature) ? `${Math.round(num(d.temperature))} °C` : '', 3)
			]);
		});
	// one entry per volume: Linux mounts one btrfs volume at /, /home, /var/log… (the first mount names it)
	const volumeSeen = new Set<string>();
	const volumes = list(raw.fsSize)
		.filter((v) => {
			if (num(v.size) <= 1e9 || NOT_A_DRIVE.test(str(v.type))) return false;
			const dev = str(v.fs) || str(v.mount);
			if (volumeSeen.has(dev)) return false;
			volumeSeen.add(dev);
			return true;
		})
		.map((v) =>
			item(
				`Drive ${str(v.mount)}`,
				'',
				[
					F('Size', size(num(v.size)), 3),
					F(
						'Free',
						`${size(num(v.available) || num(v.size) - num(v.used))} (${Math.round(100 - num(v.use))}%)`,
						3
					),
					F('Format', val(v.type), 3)
				],
				3
			)
		);
	add('storage', 'Storage', 'disk', [...drives, ...volumes]);

	/* ---- displays */
	add(
		'display',
		'Displays',
		'display',
		list(gfx.displays).map((d) => {
			const x = num(d.sizeX);
			const y = num(d.sizeY);
			const inch = x && y ? Math.round((Math.sqrt(x ** 2 + y ** 2) / 25.4) * 10) / 10 : 0;
			const model = val(d.model);
			const name =
				model && !/generic|default monitor|^pnp/i.test(model)
					? model
					: yes(d.builtin)
						? 'Built-in screen'
						: 'Monitor';
			const cx = num(d.currentResX);
			const rx = num(d.resolutionX);
			return item(name, d.vendor, [
				F(
					'Resolution',
					cx ? `${cx} × ${num(d.currentResY)}` : rx ? `${rx} × ${num(d.resolutionY)}` : '',
					1
				),
				F('Refresh rate', num(d.currentRefreshRate) ? `${num(d.currentRefreshRate)} Hz` : '', 1),
				F('Size', inch > 5 && inch < 120 ? `${inch}"` : '', 2),
				F('Connection', val(d.connection), 2),
				F('Main display', yes(d.main) ? 'Yes' : '', 3),
				F('Colour depth', num(d.pixelDepth) ? `${num(d.pixelDepth)}-bit` : '', 3),
				F('Native resolution', rx && cx && rx !== cx ? `${rx} × ${num(d.resolutionY)}` : '', 3)
			]);
		})
	);

	/* ---- network: real adapters only (no loopback, VPN, VM or Bluetooth ones); no addresses */
	const wifi = list(raw.wifiInterfaces);
	const nics = list(raw.networkInterfaces).filter(
		(n) =>
			!yes(n.internal) &&
			!yes(n.virtual) &&
			!VIRTUAL_NIC.test(`${str(n.ifaceName)} ${str(n.iface)}`)
	);
	add(
		'net',
		'Network',
		'net',
		nics.map((n) => {
			const w = wifi.find((x) => str(x.iface) === str(n.iface) || str(x.id) === str(n.iface));
			const up = str(n.operstate) === 'up';
			const sp = num(n.speed);
			const t = str(n.type);
			return item(
				str(w?.model) || str(n.ifaceName) || str(n.iface),
				w?.vendor,
				[
					F('Type', t === 'wireless' ? 'Wi-Fi' : t === 'wired' ? 'Ethernet' : val(t), 1),
					F('Link speed', sp ? (sp >= 1000 ? `${sp / 1000} Gb/s` : `${sp} Mb/s`) : '', 2),
					F('Status', up ? 'Connected' : str(n.operstate) === 'down' ? 'Not connected' : '', 2)
				],
				up ? 1 : 2
			);
		})
	);

	/* ---- audio */
	add(
		'audio',
		'Audio',
		'audio',
		list(raw.audio)
			.filter((a) => str(a.name) && !VIRTUAL_AUDIO.test(str(a.name)))
			.map((a) =>
				item(
					a.name,
					a.manufacturer,
					[
						F(
							'Kind',
							yes(a.in) && yes(a.out)
								? 'In + out'
								: yes(a.out)
									? 'Output'
									: yes(a.in)
										? 'Input'
										: val(a.type),
							2
						),
						F('Connection', val(a.interfaceType), 3),
						F('Default', yes(a.default) ? 'Yes' : '', 3)
					],
					2
				)
			)
	);

	/* ---- battery */
	if (yes(bat.hasBattery)) {
		const designed = num(bat.designedCapacity);
		const full = num(bat.maxCapacity);
		const unit = str(bat.capacityUnit) || 'mWh';
		const wear = designed && full ? Math.round((full / designed) * 100) : 0;
		const pct = bat.percent;
		add('battery', 'Battery', 'battery', [
			item(val(bat.model) || 'Battery', bat.manufacturer, [
				F(
					'Charge',
					typeof pct === 'number' ? `${pct}%${yes(bat.isCharging) ? ' (charging)' : ''}` : '',
					1
				),
				F('Health', wear ? `${Math.min(wear, 100)}% of its original capacity` : '', 1),
				F('Design capacity', designed ? `${designed} ${unit}` : '', 2),
				F('Full charge now', full ? `${full} ${unit}` : '', 2),
				F('Charge cycles', num(bat.cycleCount) || '', 2),
				F('Voltage', num(bat.voltage) ? `${num(bat.voltage)} V` : '', 3)
			])
		]);
	}

	/* ---- devices plugged in (keyboards, mice, headsets…), each name once; hubs and controllers left out */
	const seen = new Set<string>();
	add(
		'usb',
		'USB devices',
		'usb',
		list(raw.usb)
			.filter((u) => {
				const n = clean(u.name);
				if (!n || USB_PLUMBING.test(n) || seen.has(n)) return false;
				seen.add(n);
				return true;
			})
			.map((u) => {
				const maker = str(u.manufacturer) || str(u.vendor);
				return item(u.name, maker, [F('Kind', val(u.type), 3), F('Maker', val(maker), 3)], 3);
			})
	);
	add(
		'bt',
		'Bluetooth devices',
		'bt',
		list(raw.bluetoothDevices)
			.filter((b) => str(b.name))
			.map((b) =>
				item(
					b.name,
					b.manufacturer,
					[
						F('Kind', val(b.type), 3),
						F('Connected', yes(b.connected) ? 'Yes' : 'No', 3),
						F('Battery', num(b.batteryPercent) ? `${num(b.batteryPercent)}%` : '', 3)
					],
					3
				)
			)
	);

	/* ---- operating system */
	const osName = clean(str(osi.distro) || machine.type());
	const build = str(osi.build);
	add('os', 'Operating system', 'os', [
		item(osName, /windows/i.test(osName) ? 'Microsoft' : '', [
			F(
				'Version',
				joined(
					[val(osi.release), build && build !== str(osi.release) ? `build ${build}` : ''],
					', '
				),
				1
			),
			F('Edition', val(osi.codename), 2),
			F('Architecture', str(osi.arch), 2),
			F('Kernel', val(osi.kernel), 3),
			F('Up for', upFor(machine.uptime()), 3)
		])
	]);

	const system =
		machine.platform === 'win32' ? 'Windows' : machine.platform === 'darwin' ? 'Mac' : 'Linux';
	return {
		device: {
			name: val(osi.hostname) || machine.hostname(),
			kind: machine.platform === 'darwin' ? 'Mac' : `${system} ${isLaptop ? 'laptop' : 'PC'}`,
			os: joined([osName, val(osi.release)]),
			maker: val(sys.manufacturer),
			model: val(sys.model)
		},
		sections: S
	};
}
