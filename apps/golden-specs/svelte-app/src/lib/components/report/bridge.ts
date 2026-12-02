// The report's host call (`scan`, docs/host-bridge.md), and the small preview a plain browser makes of itself.
import { call, hasHost } from '#lib/bridge.js';
import { parseReport, type Report, type WireReport } from '#lib/contract/index.js';
import { texts } from './texts.js';

/** what a browser can tell about itself, read from the page (never in the app) */
export interface BrowserFacts {
	threads: number;
	renderer: string;
	width: number;
	height: number;
}

/** reads the browser's facts: its threads, the graphics renderer WebGL names, the screen in device pixels */
export function browserFacts(): BrowserFacts {
	let renderer = '';
	try {
		const gl = document.createElement('canvas').getContext('webgl');
		if (gl) {
			const info = gl.getExtension('WEBGL_debug_renderer_info');
			const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
			renderer = typeof name === 'string' ? name : '';
		}
	} catch {}
	return {
		threads: navigator.hardwareConcurrency || 0,
		renderer,
		width: Math.round(screen.width * devicePixelRatio),
		height: Math.round(screen.height * devicePixelRatio)
	};
}

/** the preview report a plain browser shows (the released app's three cards) */
export function browserReport(f: BrowserFacts): WireReport {
	const t = texts;
	const gpuName =
		f.renderer
			.replace(/^ANGLE \((.*)\)$/, '$1')
			.split(',')
			.slice(-2, -1)[0]
			?.trim() || f.renderer;
	return {
		device: { name: t.preview, kind: t.previewKind, os: '', maker: '', model: '' },
		sections: [
			{
				id: 'cpu',
				title: t.previewParts.cpu,
				icon: 'cpu',
				items: [
					{
						name: t.previewNames.cpu,
						vendor: '',
						lvl: 1,
						fields: [[t.previewFields.threads, f.threads ? String(f.threads) : '?', 1]]
					}
				]
			},
			...(f.renderer
				? [
						{
							id: 'gpu',
							title: t.previewParts.gpu,
							icon: 'gpu' as const,
							items: [
								{
									name: gpuName,
									vendor: '',
									lvl: 1 as const,
									fields: [[t.previewFields.renderer, f.renderer, 3] as [string, string, 3]]
								}
							]
						}
					]
				: []),
			{
				id: 'display',
				title: t.previewParts.display,
				icon: 'display',
				items: [
					{
						name: t.previewNames.screen,
						vendor: '',
						lvl: 1,
						fields: [[t.previewFields.resolution, `${f.width} × ${f.height}`, 1]]
					}
				]
			}
		]
	};
}

/** asks the host to read the hardware (a plain browser reads itself); null when nothing usable came back */
export async function readHardware(): Promise<Report | null> {
	if (!hasHost()) return parseReport(browserReport(browserFacts()));
	return parseReport(await call('scan'));
}
