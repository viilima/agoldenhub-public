<script lang="ts">
	// The moving line under the sound, just for looks: the real sound while Listen plays, else a slow random drift,
	// smoother for brown and busier for white. Stops while the page is hidden or motion is reduced.
	import { gainOf } from '#lib/engine/preview.js';
	import { prefs, sound } from '#lib/state/index.js';
	import { listen } from './listen.svelte.js';

	const POINTS = 160;
	const SAMPLES = 256;
	let canvas: HTMLCanvasElement | undefined = $state();

	$effect(() => {
		const cv = canvas;
		const g = cv?.getContext('2d');
		if (!cv || !g) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const walk = new Float32Array(POINTS);
		let drift = 0;
		let amp = 0;
		let buffer: Float32Array<ArrayBuffer> | null = null;
		let frame = 0;
		const gold = getComputedStyle(cv).getPropertyValue('--gold').trim() || '#e3b341';

		function draw(): void {
			frame = requestAnimationFrame(draw);
			if (document.hidden || !cv || !g) return;
			const scale = devicePixelRatio || 1;
			const w = Math.round(cv.clientWidth * scale);
			const h = Math.round(cv.clientHeight * scale);
			if (cv.width !== w || cv.height !== h) {
				cv.width = w;
				cv.height = h;
			}
			g.clearRect(0, 0, w, h);
			amp += ((listen.playing ? 1 : 0) - amp) * 0.06;
			g.lineWidth = Math.max(1.5, h / 28);
			g.lineJoin = 'round';
			g.strokeStyle = gold;
			g.globalAlpha = 0.25 + 0.6 * amp;
			g.beginPath();
			const analyser = listen.preview.analyser;
			if (analyser && listen.playing) {
				buffer ??= new Float32Array(analyser.fftSize);
				analyser.getFloatTimeDomainData(buffer);
				const k = 1 / Math.max(0.02, gainOf(prefs.volume));
				for (let i = 0; i < SAMPLES; i++) {
					const y = h / 2 - Math.max(-1, Math.min(1, (buffer[i * 8] ?? 0) * k * 1.2)) * h * 0.45;
					const x = (i / (SAMPLES - 1)) * w;
					if (i) g.lineTo(x, y);
					else g.moveTo(x, y);
				}
			} else {
				const bright = Math.max(0, Math.min(1, (sound.params.tilt + 9) / 15));
				walk.copyWithin(0, 1);
				drift = (drift + (Math.random() * 2 - 1) * (0.08 + 0.42 * bright)) * (0.96 - 0.46 * bright);
				walk[POINTS - 1] = drift;
				for (let i = 0; i < POINTS; i++) {
					const y =
						h / 2 - Math.max(-1, Math.min(1, walk[i] ?? 0)) * h * 0.42 * (0.12 + 0.88 * amp);
					const x = (i / (POINTS - 1)) * w;
					if (i) g.lineTo(x, y);
					else g.moveTo(x, y);
				}
			}
			g.stroke();
		}
		draw();
		return () => {
			cancelAnimationFrame(frame);
		};
	});
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
	canvas {
		display: block;
		width: 100%;
		height: 2.4rem;
		opacity: 0.9;
	}
</style>
