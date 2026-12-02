// Reports for the tests: a desktop PC as the desktop collector describes one.
import type { Report } from '#lib/contract/index.js';

export const pc: Report = {
	device: {
		name: 'DESK',
		kind: 'Windows PC',
		os: 'Windows 11 Pro 24H2',
		maker: 'MSI',
		model: 'MS-7E49'
	},
	sections: [
		{
			id: 'system',
			title: 'System',
			icon: 'system',
			parts: [{ name: 'Desktop PC', vendor: '', detail: 1, fields: [['Type', 'Desktop', 1]] }]
		},
		{
			id: 'cpu',
			title: 'Processor',
			icon: 'cpu',
			parts: [
				{
					name: 'AMD Ryzen 9 9950X3D 16-Core Processor',
					vendor: 'AMD',
					detail: 1,
					fields: [
						['Cores / threads', '16 cores · 32 threads', 1],
						['L3 cache', '128 MB', 2],
						['Instruction sets', 'AVX2, AVX512F', 3]
					]
				}
			]
		},
		{
			id: 'gpu',
			title: 'Graphics',
			icon: 'gpu',
			parts: [
				{
					name: 'NVIDIA GeForce RTX 5090',
					vendor: 'NVIDIA',
					detail: 1,
					fields: [['Video memory', '32 GB', 1]]
				},
				{
					name: 'AMD Radeon(TM) Graphics',
					vendor: 'Advanced Micro Devices, Inc.',
					detail: 1,
					fields: [['Video memory', '2 GB (shared)', 1]]
				}
			]
		},
		{
			id: 'ram',
			title: 'Memory',
			icon: 'ram',
			parts: [
				{
					name: '64 GB DDR5 memory',
					vendor: '',
					detail: 1,
					fields: [
						['Installed', '64 GB', 1],
						['Speed', '6400 MT/s', 1],
						['Sticks', '2 × 32 GB', 1]
					]
				},
				{ name: 'CMH32GX5M2B6400C32', vendor: 'Corsair', detail: 2, fields: [['Size', '32 GB', 2]] }
			]
		},
		{
			id: 'board',
			title: 'Motherboard',
			icon: 'board',
			parts: [
				{
					name: 'MSI MAG X870 TOMAHAWK WIFI',
					vendor: 'MSI',
					detail: 1,
					fields: [['BIOS', 'AMI 1.A0', 2]]
				}
			]
		},
		{
			id: 'display',
			title: 'Displays',
			icon: 'display',
			parts: [
				{
					name: 'Odyssey G9',
					vendor: 'Samsung',
					detail: 1,
					fields: [
						['Resolution', '5120 × 1440', 1],
						['Refresh rate', '240 Hz', 1],
						['Main display', 'Yes', 3]
					]
				}
			]
		},
		{
			id: 'os',
			title: 'Operating system',
			icon: 'os',
			parts: [
				{
					name: 'Windows 11 Pro',
					vendor: 'Microsoft',
					detail: 1,
					fields: [['Version', '24H2, build 26300', 1]]
				}
			]
		},
		{
			id: 'storage',
			title: 'Storage',
			icon: 'disk',
			parts: [{ name: 'Drive C:', vendor: '', detail: 3, fields: [['Size', '2 TB', 3]] }]
		}
	]
};
