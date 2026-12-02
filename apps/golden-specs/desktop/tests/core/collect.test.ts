import { afterEach, describe, expect, test, vi } from 'vitest';
import type { WireReport } from '@agoldenhub/golden-specs-svelte-app/contract';
import { collect, LIMITS, type Machine, type SiCall, type Source } from '../../src/core/collect.js';

// systeminformation never runs here: every call is a fake answer (what si gave on a Windows desktop, trimmed)
const ANSWERS: Record<SiCall, unknown> = {
	cpu: {
		manufacturer: 'Intel',
		brand: 'Core™ i7-12700K',
		speed: 3.6,
		speedMax: 5.0,
		cores: 20,
		physicalCores: 12,
		performanceCores: 8,
		efficiencyCores: 4,
		socket: 'LGA1700',
		family: '6',
		model: '151',
		stepping: '2',
		virtualization: true,
		flags: 'fpu sse4_2 avx avx2 aes sha_ni',
		cache: { l1d: 491520, l1i: 655360, l2: 12582912, l3: 26214400 }
	},
	cpuCurrentSpeed: { avg: 4.7 },
	mem: { total: 34359738368, active: 12884901888 },
	memLayout: [
		{
			size: 17179869184,
			bank: 'BANK 0',
			type: 'DDR4',
			clockSpeed: 3200,
			formFactor: 'DIMM',
			manufacturer: '80CE000080CE',
			partNum: 'M378A2K43EB1-CWE',
			serialNum: 'SERIAL-RAM-1',
			voltageConfigured: 1.2
		},
		{
			size: 17179869184,
			bank: 'BANK 2',
			type: 'DDR4',
			clockSpeed: 3200,
			formFactor: 'DIMM',
			manufacturer: 'Unknown',
			partNum: '',
			serialNum: 'SERIAL-RAM-2'
		},
		{ size: 0, bank: 'BANK 1' }
	],
	graphics: {
		controllers: [
			{
				vendor: 'NVIDIA Corporation',
				subVendor: 'Micro-Star International Co., Ltd.',
				model: 'NVIDIA GeForce RTX 3070',
				vram: 8192,
				vramDynamic: false,
				driverVersion: '31.0.15.5222',
				temperatureGpu: 47.6
			},
			{ vendor: 'Microsoft', model: 'Microsoft Basic Display Adapter', vram: 0 },
			{ vendor: 'Parsec', model: 'Parsec Virtual Display Adapter' }
		],
		displays: [
			{
				vendor: 'Dell',
				model: 'DELL U2720Q',
				main: true,
				builtin: false,
				connection: 'DP',
				sizeX: 597,
				sizeY: 336,
				pixelDepth: 32,
				resolutionX: 3840,
				resolutionY: 2160,
				currentResX: 2560,
				currentResY: 1440,
				currentRefreshRate: 60,
				serial: 'SERIAL-SCREEN'
			},
			{ vendor: '', model: 'Generic PnP Monitor', currentResX: 1920, currentResY: 1080 }
		]
	},
	system: {
		manufacturer: 'To be filled by O.E.M.',
		model: 'System Product Name',
		version: 'System Version',
		serial: 'SERIAL-SYSTEM',
		uuid: 'UUID-SYSTEM',
		sku: 'SKU',
		virtual: false
	},
	baseboard: {
		manufacturer: 'ASUSTeK COMPUTER INC.',
		model: 'PRIME Z690-P',
		version: 'Rev 1.xx',
		serial: 'SERIAL-BOARD',
		memSlots: 4,
		memMax: 137438953472
	},
	chassis: { type: 'Desktop', serial: 'SERIAL-CHASSIS' },
	bios: { vendor: 'American Megatrends Inc.', version: '2212', releaseDate: '2023-03-10' },
	diskLayout: [
		{
			type: 'NVMe',
			name: 'Samsung SSD 980 PRO 1TB',
			vendor: 'Samsung',
			size: 1000204886016,
			interfaceType: 'NVMe',
			smartStatus: 'Ok',
			serialNum: 'SERIAL-DISK',
			firmwareRevision: '5B2QGXA7',
			temperature: 38
		},
		{
			type: 'HD',
			name: '',
			vendor: 'WDC',
			size: 2000398934016,
			interfaceType: 'SATA',
			smartStatus: 'unknown'
		},
		{ type: 'SSD', name: 'Empty slot', size: 0 }
	],
	fsSize: [
		{
			fs: 'C:',
			type: 'NTFS',
			size: 999000000000,
			used: 400000000000,
			available: 599000000000,
			use: 40,
			mount: 'C:'
		},
		{ fs: 'D:', type: 'NTFS', size: 500000000, used: 1, available: 1, use: 1, mount: 'D:' },
		{ fs: 'net', type: 'cifs', size: 9e12, used: 0, available: 9e12, use: 0, mount: 'Z:' }
	],
	osInfo: {
		platform: 'Windows',
		distro: 'Microsoft Windows 11 Pro',
		release: '10.0.22631',
		build: '22631',
		codename: '',
		kernel: '10.0.22631',
		arch: 'x64',
		hostname: 'GAMING-PC',
		serial: 'SERIAL-OS',
		uefi: true
	},
	networkInterfaces: [
		{
			iface: 'Ethernet',
			ifaceName: 'Intel(R) Ethernet Connection (17) I219-V',
			mac: 'aa:bb:cc:dd:ee:ff',
			ip4: '192.168.1.20',
			internal: false,
			virtual: false,
			operstate: 'up',
			type: 'wired',
			speed: 1000
		},
		{
			iface: 'Wi-Fi',
			ifaceName: 'Wi-Fi',
			mac: '11:22:33:44:55:66',
			internal: false,
			virtual: false,
			operstate: 'down',
			type: 'wireless',
			speed: null
		},
		{
			iface: 'vEthernet (WSL)',
			ifaceName: 'Hyper-V Virtual Ethernet Adapter',
			internal: false,
			virtual: false
		},
		{ iface: 'Loopback', ifaceName: 'Loopback Pseudo-Interface 1', internal: true },
		{ iface: 'Tailscale', ifaceName: 'Tailscale Tunnel', internal: false, virtual: false }
	],
	wifiInterfaces: [
		{
			id: 'Wi-Fi',
			iface: 'Wi-Fi',
			model: 'Intel(R) Wi-Fi 6 AX201 160MHz',
			vendor: 'Intel Corporation',
			mac: '11:22:33:44:55:66'
		}
	],
	audio: [
		{
			name: 'Realtek High Definition Audio',
			manufacturer: 'Realtek',
			in: true,
			out: true,
			default: true
		},
		{ name: 'Steam Streaming Speakers', manufacturer: 'Valve', out: true },
		{ name: '' }
	],
	battery: { hasBattery: false },
	usb: [
		{ name: 'USB Root Hub (USB 3.0)', manufacturer: 'Intel' },
		{
			name: 'G502 HERO Gaming Mouse',
			manufacturer: 'Logitech',
			type: 'Mouse',
			serialNumber: 'SERIAL-USB'
		},
		{ name: 'G502 HERO Gaming Mouse', manufacturer: 'Logitech', type: 'Mouse' },
		{ name: 'Generic USB Hub' }
	],
	bluetoothDevices: [
		{
			name: 'WH-1000XM4',
			manufacturer: 'Sony',
			type: 'Headphones',
			connected: true,
			batteryPercent: 80,
			macDevice: 'de:ad:be:ef:00:01'
		},
		{ name: '' }
	]
};

const windowsPc: Machine = {
	platform: 'win32',
	arch: 'x64',
	hostname: () => 'fallback-name',
	type: () => 'Windows_NT',
	uptime: () => 3 * 86400 + 4 * 3600 + 120
};

const sourceOf = (answers: Partial<Record<SiCall, unknown>>): Source => {
	const out = {} as Source;
	for (const name of Object.keys(LIMITS) as SiCall[]) {
		out[name] = () =>
			name in answers ? Promise.resolve(answers[name]) : Promise.resolve(undefined);
	}
	return out;
};

const section = (r: WireReport, id: string) => r.sections.find((s) => s.id === id);
const fields = (r: WireReport, id: string, part = 0): Record<string, string> =>
	Object.fromEntries(section(r, id)?.items[part]?.fields.map(([k, v]) => [k, v]) ?? []);

describe('a Windows desktop', async () => {
	const r = await collect(sourceOf(ANSWERS), windowsPc);

	test('the device: its name, kind and system; the placeholder maker and model are dropped', () => {
		expect(r.device).toEqual({
			name: 'GAMING-PC',
			kind: 'Windows PC',
			os: 'Microsoft Windows 11 Pro 10.0.22631',
			maker: '',
			model: ''
		});
	});
	test('the sections, in the released order, with their icons', () => {
		expect(r.sections.map((s) => [s.id, s.title, s.icon])).toEqual([
			['system', 'System', 'system'],
			['cpu', 'Processor', 'cpu'],
			['gpu', 'Graphics', 'gpu'],
			['ram', 'Memory', 'ram'],
			['board', 'Motherboard', 'board'],
			['storage', 'Storage', 'disk'],
			['display', 'Displays', 'display'],
			['net', 'Network', 'net'],
			['audio', 'Audio', 'audio'],
			['usb', 'USB devices', 'usb'],
			['bt', 'Bluetooth devices', 'bt'],
			['os', 'Operating system', 'os']
		]);
	});
	test('no serial number, UUID, MAC or IP address anywhere', () => {
		const text = JSON.stringify(r);
		expect(text).not.toMatch(/SERIAL|UUID|aa:bb|11:22|de:ad|192\.168/);
	});
	test('system: a desktop with no name of its own', () => {
		expect(section(r, 'system')?.items[0]?.name).toBe('Desktop PC');
		expect(fields(r, 'system')).toEqual({ Type: 'Desktop', SKU: 'SKU' });
	});
	test('processor: tidy name, hybrid cores, clocks, caches, instruction sets', () => {
		const cpu = section(r, 'cpu')?.items[0];
		expect([cpu?.name, cpu?.vendor]).toEqual(['Intel Core i7-12700K', 'Intel']);
		expect(fields(r, 'cpu')).toMatchObject({
			'Cores / threads': '12 cores · 20 threads',
			'Core types': '8 performance + 4 efficient',
			'Base clock': '3.6 GHz',
			'Max boost': '5.0 GHz',
			'Current clock': '4.7 GHz (average)',
			'L2 cache': '13 MB',
			'L3 cache': '26 MB',
			'L1 cache': '1120 KB',
			Socket: 'LGA1700',
			Architecture: 'x86-64',
			Virtualization: 'Supported',
			'Family / model / stepping': '6 / 151 / 2',
			'Instruction sets': 'SSE4.2, AVX, AVX2, AES, SHA.NI'
		});
	});
	test('graphics: virtual adapters left out; the card maker named when it differs', () => {
		const gpu = section(r, 'gpu');
		expect(gpu?.items.map((i) => [i.name, i.vendor])).toEqual([
			['NVIDIA GeForce RTX 3070', 'NVIDIA']
		]);
		expect(fields(r, 'gpu')).toMatchObject({
			'Video memory': '8 GB',
			'Made by': 'MSI',
			Temperature: '48 °C'
		});
	});
	test('memory: a summary, then each stick with its JEDEC maker read as a name', () => {
		const ram = section(r, 'ram');
		expect(ram?.items.map((i) => [i.name, i.vendor, i.lvl])).toEqual([
			['32 GB DDR4 memory', '', 1],
			['M378A2K43EB1-CWE', 'Samsung', 2],
			['16 GB DDR4', '', 2]
		]);
		expect(fields(r, 'ram')).toEqual({
			Installed: '32 GB',
			Usable: '32 GB',
			Speed: '3200 MT/s',
			Sticks: '2 × 16 GB',
			Slots: '2 of 4 used',
			'Max supported': '128 GB',
			'In use right now': '12 GB of 32 GB'
		});
	});
	test('motherboard: brands shortened, firmware', () => {
		expect(section(r, 'board')?.items[0]?.name).toBe('ASUS PRIME Z690-P');
		expect(fields(r, 'board')).toMatchObject({
			BIOS: 'AMI 2212',
			Firmware: 'UEFI',
			'Memory slots': '4'
		});
	});
	test('storage: drives with their kind, then volumes over 1 GB (no network shares)', () => {
		expect(section(r, 'storage')?.items.map((i) => [i.name, i.lvl])).toEqual([
			['Samsung SSD 980 PRO 1TB', 1],
			['Hard drive', 1],
			['Drive C:', 3]
		]);
		expect(fields(r, 'storage')).toMatchObject({
			Capacity: '1 TB',
			Type: 'NVMe SSD',
			'Health (SMART)': 'Ok'
		});
		expect(fields(r, 'storage', 1)).not.toHaveProperty('Health (SMART)');
		expect(fields(r, 'storage', 2)).toEqual({ Size: '1 TB', Free: '599 GB (60%)', Format: 'NTFS' });
	});
	test('displays: size in inches, native resolution when scaled, a generic monitor is "Monitor"', () => {
		expect(section(r, 'display')?.items.map((i) => i.name)).toEqual(['DELL U2720Q', 'Monitor']);
		expect(fields(r, 'display')).toMatchObject({
			Resolution: '2560 × 1440',
			Size: '27"',
			'Native resolution': '3840 × 2160'
		});
	});
	test('network: real adapters only, Wi-Fi named by its card', () => {
		expect(section(r, 'net')?.items.map((i) => [i.name, i.vendor, i.lvl])).toEqual([
			['Intel Ethernet Connection (17) I219-V', '', 1],
			['Intel Wi-Fi 6 AX201 160MHz', 'Intel', 2]
		]);
		expect(fields(r, 'net', 1)).toEqual({ Type: 'Wi-Fi', Status: 'Not connected' });
	});
	test('audio, USB and Bluetooth: virtual and unnamed devices out, each USB name once, no hubs', () => {
		expect(section(r, 'audio')?.items.map((i) => i.name)).toEqual([
			'Realtek High Definition Audio'
		]);
		expect(section(r, 'usb')?.items.map((i) => i.name)).toEqual(['G502 HERO Gaming Mouse']);
		expect(fields(r, 'bt')).toEqual({ Kind: 'Headphones', Connected: 'Yes', Battery: '80%' });
	});
	test('operating system: version with build, uptime', () => {
		expect(section(r, 'os')?.items[0]?.vendor).toBe('Microsoft');
		expect(fields(r, 'os')).toMatchObject({
			Version: '10.0.22631, build 22631',
			'Up for': '3 days 4 h'
		});
	});
});

describe('a Linux laptop', () => {
	test('a battery makes it a laptop, with its health', async () => {
		const r = await collect(
			sourceOf({
				battery: {
					hasBattery: true,
					percent: 81,
					isCharging: true,
					designedCapacity: 57000,
					maxCapacity: 48450,
					capacityUnit: 'mWh',
					cycleCount: 212
				},
				osInfo: { distro: 'Ubuntu', release: '24.04', build: '24.04' }
			}),
			{ ...windowsPc, platform: 'linux', uptime: () => 5 * 3600 + 12 * 60 }
		);
		expect(r.device.kind).toBe('Linux laptop');
		expect(fields(r, 'battery')).toMatchObject({
			Charge: '81% (charging)',
			Health: '85% of its original capacity',
			'Charge cycles': '212'
		});
		expect(fields(r, 'os')).toMatchObject({ Version: '24.04', 'Up for': '5 h 12 min' });
	});
	test('one btrfs volume mounted at several places is one drive; overlays and fuse mounts are left out', async () => {
		const vol = {
			fs: '/dev/dm-0',
			type: 'btrfs',
			size: 995790344192,
			used: 1,
			available: 1,
			use: 1
		};
		const r = await collect(
			sourceOf({
				fsSize: [
					{ ...vol, mount: '/' },
					{ ...vol, mount: '/home' },
					{
						fs: 'fuse-overlayfs',
						type: 'fuse.fuse-overlayfs',
						size: 3e9,
						mount: '/run/user/1000/psd/x'
					},
					{ fs: 'overlay', type: 'overlay', size: 9e11, mount: '/var/lib/waydroid/rootfs' }
				],
				networkInterfaces: [
					{ iface: 'docker0', ifaceName: 'docker0', operstate: 'up', type: 'wired' }
				]
			}),
			{ ...windowsPc, platform: 'linux' }
		);
		expect(section(r, 'storage')?.items.map((i) => i.name)).toEqual(['Drive /']);
		expect(section(r, 'net')).toBeUndefined();
	});
});

describe('when systeminformation fails or hangs', () => {
	afterEach(() => {
		vi.useRealTimers();
	});
	test('nothing known: only the system and operating system parts, from Node', async () => {
		const r = await collect(sourceOf({}), windowsPc);
		expect(r.sections.map((s) => s.id)).toEqual(['system', 'os']);
		expect(r.device).toMatchObject({ name: 'fallback-name', kind: 'Windows PC', os: 'Windows_NT' });
	});
	test('a call that throws gives its empty answer, the others go on', async () => {
		const source = { ...sourceOf(ANSWERS), cpu: () => Promise.reject(new Error('WMI')) };
		const r = await collect(source, windowsPc);
		expect(section(r, 'cpu')).toBeUndefined();
		expect(section(r, 'gpu')).toBeDefined();
	});
	test('a call that hangs is given up after its time limit', async () => {
		vi.useFakeTimers();
		const source = { ...sourceOf(ANSWERS), graphics: () => new Promise<never>(() => {}) };
		let done: WireReport | null = null;
		void collect(source, windowsPc).then((r) => {
			done = r;
		});
		await vi.advanceTimersByTimeAsync(LIMITS.graphics - 1);
		expect(done).toBeNull();
		await vi.advanceTimersByTimeAsync(1);
		expect(done).not.toBeNull();
		const r = done as WireReport | null;
		expect(r?.sections.map((s) => s.id)).not.toContain('gpu');
		expect(r?.sections.map((s) => s.id)).toContain('cpu');
	});
});
