<script lang="ts">
	// The gold coin: heads (a crown) on the front, tails (a flame) on the back, turned in 3D to the side that landed.
	// A tap, a click or Enter flips it.
	import { texts } from './texts.js';

	interface Props {
		/** degrees about the vertical axis: a multiple of 360 shows heads, plus 180 tails */
		turn: number;
		onflip: () => void;
	}

	let { turn, onflip }: Props = $props();

	function keydown(event: KeyboardEvent): void {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		event.stopPropagation();
		onflip();
	}
</script>

<div
	class="coin"
	role="button"
	tabindex="0"
	aria-label={texts.flipCoin}
	title={texts.tapToFlip}
	style:transform="rotateY({turn}deg)"
	onclick={onflip}
	onkeydown={keydown}
>
	<div class="face heads">
		<svg viewBox="0 0 100 100" aria-hidden="true">
			<circle class="ring" cx="50" cy="50" r="44" />
			<g class="dots">
				<circle cx="50" cy="9" r="1.6" /><circle cx="91" cy="50" r="1.6" />
				<circle cx="50" cy="91" r="1.6" /><circle cx="9" cy="50" r="1.6" />
			</g>
			<path d="M24 66 L20 33 L37 49 L50 24 L63 49 L80 33 L76 66 Z" />
			<rect x="23" y="69" width="54" height="7" rx="2" />
			<circle cx="20" cy="31" r="4" /><circle cx="50" cy="21" r="4.5" /><circle
				cx="80"
				cy="31"
				r="4"
			/>
			<path class="cut" d="M44 56 L50 47 L56 56 L50 62 Z" />
			<circle class="cut" cx="34" cy="58" r="2.6" /><circle class="cut" cx="66" cy="58" r="2.6" />
		</svg>
		<small>{texts.headsFace}</small>
	</div>
	<div class="face tails">
		<svg viewBox="0 0 100 100" aria-hidden="true">
			<circle class="ring" cx="50" cy="50" r="44" />
			<g class="dots">
				<circle cx="50" cy="9" r="1.6" /><circle cx="91" cy="50" r="1.6" />
				<circle cx="50" cy="91" r="1.6" /><circle cx="9" cy="50" r="1.6" />
			</g>
			<path
				d="M50 16 C58 32 72 40 72 58 C72 72 62 81 50 81 C38 81 28 72 28 58 C28 47 34 41 39 35 C40 45 44 50 48 52 C45 40 45 28 50 16 Z"
			/>
			<path
				class="cut"
				d="M50 48 C55 56 61 61 61 68 C61 74 56 78 50 78 C44 78 39 74 39 68 C39 62 45 57 50 48 Z"
			/>
		</svg>
		<small>{texts.tailsFace}</small>
	</div>
</div>

<style>
	.coin {
		--engrave: color-mix(in srgb, var(--gold) 38%, black);
		width: 180px;
		height: 180px;
		position: relative;
		transform-style: preserve-3d;
		transition: transform 1.6s cubic-bezier(0.2, 0.7, 0.2, 1);
		cursor: pointer;
		outline: none;
		-webkit-tap-highlight-color: transparent;
	}
	.face {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
		display: grid;
		place-items: center;
		align-content: center;
		background: radial-gradient(
			circle at 35% 30%,
			color-mix(in srgb, var(--gold) 45%, white),
			var(--gold) 45%,
			color-mix(in srgb, var(--gold) 70%, black)
		);
		box-shadow:
			inset 0 0 0 8px rgb(0 0 0 / 12%),
			inset 0 0 0 11px rgb(255 240 200 / 35%),
			0 10px 30px rgb(0 0 0 / 45%);
		color: var(--engrave);
	}
	.coin:focus-visible .face {
		box-shadow:
			inset 0 0 0 8px rgb(0 0 0 / 12%),
			inset 0 0 0 11px rgb(255 240 200 / 35%),
			0 0 0 4px var(--gold),
			0 10px 30px rgb(0 0 0 / 45%);
	}
	.face svg {
		width: 118px;
		height: 118px;
		fill: var(--engrave);
		filter: drop-shadow(0 1px 0 rgb(255 240 200 / 65%));
	}
	.ring {
		fill: none;
		stroke: var(--engrave);
		stroke-width: 1.4;
		stroke-dasharray: 2 3;
		opacity: 0.55;
	}
	.dots {
		opacity: 0.6;
	}
	.cut {
		fill: color-mix(in srgb, var(--gold) 75%, white);
	}
	small {
		display: block;
		font-weight: 700;
		font-size: 12px;
		letter-spacing: 0.3em;
		text-align: center;
		margin-top: -6px;
		padding-left: 0.3em;
	}
	.tails {
		transform: rotateY(180deg);
	}
	@media (prefers-reduced-motion: reduce) {
		.coin {
			transition-duration: 0.01s;
		}
	}
</style>
