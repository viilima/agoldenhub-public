<script lang="ts">
	/** pull down at the top of the page (touch) to run `onrefresh`; a pill follows the finger and says what happens */
	interface Props {
		onrefresh: () => Promise<unknown>;
		/** while pulling, before the threshold */
		pullText?: string;
		/** past the threshold: letting go refreshes */
		releaseText?: string;
		/** while `onrefresh` runs */
		busyText?: string;
		/** how far (px) the finger must pull */
		threshold?: number;
		/** a CSS selector: a touch that starts inside a matching element (a slider, a text field) never pulls */
		ignore?: string;
	}

	let {
		onrefresh,
		pullText = 'Pull to refresh',
		releaseText = 'Release to refresh',
		busyText = 'Refreshing…',
		threshold = 80,
		ignore = ''
	}: Props = $props();

	let offset = $state<number | null>(null); // how far the pill is pulled down, in px; null: never pulled
	let phase = $state<'pull' | 'release' | 'busy'>('pull');
	const words = $derived(
		phase === 'busy' ? busyText : phase === 'release' ? releaseText : pullText
	);

	let startY: number | null = null,
		pulled = 0,
		busy = false;

	function ontouchstart(event: TouchEvent) {
		const touch = event.touches.item(0);
		const ignored =
			ignore !== '' && event.target instanceof Element && event.target.closest(ignore) !== null;
		startY =
			!busy && !ignored && scrollY <= 0 && event.touches.length === 1 && touch
				? touch.clientY
				: null;
		pulled = 0;
	}

	function ontouchmove(event: TouchEvent) {
		const touch = event.touches.item(0);
		if (startY === null || !touch) return;
		pulled = touch.clientY - startY;
		if (pulled <= 0 || scrollY > 0) {
			offset = 0;
			return;
		}
		offset = Math.min(pulled * 0.55, 110);
		phase = pulled > threshold ? 'release' : 'pull';
	}

	async function ontouchend() {
		if (startY === null) return;
		startY = null;
		if (pulled <= threshold) {
			offset = 0;
			return;
		}
		busy = true;
		phase = 'busy';
		offset = 60;
		try {
			await onrefresh();
		} catch {}
		setTimeout(() => {
			offset = 0;
			busy = false;
			phase = 'pull';
		}, 400);
	}
</script>

<svelte:window {ontouchstart} {ontouchmove} {ontouchend} ontouchcancel={ontouchend} />

<div
	class="pill"
	aria-hidden="true"
	style:transform={offset === null ? null : `translate(-50%, ${offset}px)`}
>
	{words}
</div>

<style>
	.pill {
		position: fixed;
		left: 50%;
		top: -44px;
		transform: translate(-50%, 0);
		z-index: 60;
		background: var(--card2);
		color: var(--text);
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 8px 16px;
		font:
			600 13.5px system-ui,
			sans-serif;
		white-space: nowrap;
		pointer-events: none;
	}
</style>
