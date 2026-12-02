// The 24×24 line drawings of the parts (SVG path data), drawn in the page (Icon.svelte) and in the saved pictures. Data
// only: the released app's set.
import type { IconName } from '#lib/contract/index.js';

export const ICON_PATHS: Readonly<Record<IconName, string>> = {
	system:
		'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M8 7h8 M8 10h8 M12 17.5a.6.6 0 1 0 0 .01',
	cpu: 'M7 7h10v10H7z M10 10h4v4h-4z M9 3v4 M12 3v4 M15 3v4 M9 17v4 M12 17v4 M15 17v4 M3 9h4 M3 12h4 M3 15h4 M17 9h4 M17 12h4 M17 15h4',
	gpu: 'M2 6h18v11H2z M20 9h2 M20 13h2 M5 17v3 M8.5 11.5a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M11.5 11.5h.01 M16.5 9v5',
	ram: 'M2 7h20v9H2z M5 10h3v3H5z M10.5 10h3v3h-3z M16 10h3v3h-3z M4 16v3 M7 16v3 M10 16v3 M14 16v3 M17 16v3 M20 16v3',
	board: 'M3 3h18v18H3z M6 6h5v5H6z M14 6h4v2h-4z M14 10h4v2h-4z M6 14h12 M6 17h12 M13 6v5',
	disk: 'M3 5h18v14H3z M15 12a3 3 0 1 0-6 0a3 3 0 1 0 6 0 M12 12h.01 M6 16h2',
	display: 'M2 4h20v13H2z M8 21h8 M12 17v4',
	net: 'M2 9a15 15 0 0 1 20 0 M5 12.5a10 10 0 0 1 14 0 M8.5 16a5 5 0 0 1 7 0 M12 19.5h.01',
	audio: 'M4 9h4l5-4v14l-5-4H4z M16.5 8.5a5 5 0 0 1 0 7 M19 6a8.5 8.5 0 0 1 0 12',
	battery: 'M2 7h17v10H2z M19 10h2v4h-2 M5 10h4v4H5z M10 10h4v4h-4z',
	usb: 'M12 2v14 M12 2l-2 3h4z M12 16a2 2 0 1 0 0 4a2 2 0 1 0 0-4 M12 13l-5-3V8 M12 11l5-2V7 M6 6h2v2H6z M16.5 5.5a1 1 0 1 0 0 2',
	bt: 'M7 7l10 10-5 4V3l5 4L7 17',
	os: 'M3 5l8-1v7.5H3z M13 3.8l8-1.3v9H13z M3 13h8v7.5l-8-1z M13 13h8v8.7l-8-1.3z',
	android:
		'M6 9h12v9a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z M6 8a6 6 0 0 1 12 0z M9.5 5.5h.01 M14.5 5.5h.01 M8 3l1.3 2 M16 3l-1.3 2 M3.5 10v6 M20.5 10v6 M10 19v3 M14 19v3',
	camera: 'M3 7h4l2-3h6l2 3h4v13H3z M12 9.5a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
	sensor: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 7v5l3 3 M12 3v2 M21 12h-2 M12 21v-2 M3 12h2',
	media: 'M3 5h18v14H3z M10 9l5 3-5 3z M3 9h3 M3 15h3 M18 9h3 M18 15h3',
	phone:
		'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M10 5h4 M12 18.5h.01',
	tv: 'M2 5h20v13H2z M7 21h10 M8 2l4 3 4-3'
};
