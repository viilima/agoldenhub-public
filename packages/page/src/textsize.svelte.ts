// Text size: the zoom of the whole page (Ctrl + / Ctrl - / Ctrl 0, Ctrl + mouse wheel, and the A− A+ row).
import { on } from 'svelte/events';
import { Timer } from '@agoldenhub/types';
import { read, write } from './storage.js';

declare global {
	interface Window {
		/** the desktop app takes Ctrl + / - / 0 before the page sees them and calls this instead (every aGolden page) */
		agTextSize?: {
			bigger(): void;
			smaller(): void;
			reset(): void;
			key(key: string): boolean;
		};
	}
}

const STORAGE_KEY = 'agolden-textsize';
const STEPS = [0.75, 0.85, 0.9, 1, 1.1, 1.25, 1.4, 1.6, 1.8];
const TOAST_MS = 1200;
const WHEEL_PAUSE_MS = 90;

class TextSize {
	zoom = $state(parseFloat(read(STORAGE_KEY) ?? '') || 1);
	/** null until the first change (there is no toast yet), then whether the toast is showing */
	toastVisible = $state<boolean | null>(null);
	#toastTimer = new Timer();

	get percent(): string {
		return `${Math.round(this.zoom * 100)}%`;
	}

	/** Zooms the page and remembers the size. Done at once, not in an effect: other code measures the zoom. */
	apply(): void {
		document.documentElement.style.zoom = String(this.zoom);
		// for CSS that wants a size on screen, not in zoomed pixels: calc(10px / var(--text-zoom, 1))
		document.documentElement.style.setProperty('--text-zoom', String(this.zoom));
		write(STORAGE_KEY, this.zoom);
	}

	bigger(): void {
		this.#step(1);
	}

	smaller(): void {
		this.#step(-1);
	}

	reset(): void {
		this.#change(1);
	}

	/**
	 * `key` is a KeyboardEvent's `key`, pressed together with Ctrl; `code` its `code`, for the number pad.
	 * Returns whether it is one of the text size keys.
	 */
	handleShortcut(key: string, code?: string): boolean {
		if (key === '+' || key === '=' || code === 'NumpadAdd') this.bigger();
		else if (key === '-' || key === '_' || code === 'NumpadSubtract') this.smaller();
		else if (key === '0' || code === 'Numpad0') this.reset();
		else return false;
		return true;
	}

	/**
	 * Ctrl + / Ctrl - / Ctrl 0 and Ctrl + mouse wheel, anywhere on the page. Started once, by src/lib/host.ts.
	 * Returns what stops listening.
	 */
	listen(): () => void {
		let lastWheelStep = 0;
		const stopKeys = on(
			document,
			'keydown',
			(event) => {
				if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
				if (this.handleShortcut(event.key, event.code)) event.preventDefault();
			},
			{ capture: true }
		);
		// passive: false, or the browser's own zoom could not be stopped
		const stopWheel = on(
			window,
			'wheel',
			(event) => {
				if (!event.ctrlKey) return;
				event.preventDefault();
				const now = Date.now();
				if (now - lastWheelStep < WHEEL_PAUSE_MS) return;
				lastWheelStep = now;
				if (event.deltaY < 0) this.bigger();
				else this.smaller();
			},
			{ capture: true, passive: false }
		);
		return () => {
			stopKeys();
			stopWheel();
		};
	}

	/**
	 * Once, before the first render: the saved size goes on the page, the keys and wheel are listened to, and the
	 * desktop host can drive it (`window.agTextSize`). Returns what stops listening.
	 */
	start(): () => void {
		window.agTextSize = {
			bigger: () => {
				this.bigger();
			},
			smaller: () => {
				this.smaller();
			},
			reset: () => {
				this.reset();
			},
			key: (key) => this.handleShortcut(key)
		};
		this.apply();
		return this.listen();
	}

	/** one step up (+1) or down (-1) from the step closest to the current size */
	#step(direction: number): void {
		let nearest = 0,
			nearestGap = Infinity;
		for (const [index, step] of STEPS.entries()) {
			const gap = Math.abs(step - this.zoom);
			if (gap < nearestGap) [nearest, nearestGap] = [index, gap];
		}
		const next = STEPS[Math.max(0, Math.min(STEPS.length - 1, nearest + direction))];
		if (next !== undefined) this.#change(next);
	}

	/** a change the user asked for: applied, then announced by the toast */
	#change(zoom: number): void {
		this.zoom = zoom;
		this.apply();
		this.toastVisible = true;
		this.#toastTimer.start(() => (this.toastVisible = false), TOAST_MS);
	}
}

export const textSize = new TextSize();
