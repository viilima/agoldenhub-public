<script lang="ts">
	// A gold die of `sides` sides showing `face`, turned by `turn` degrees while it rolls. A tap, a click or Enter rolls.
	import { type Shape, dieShape } from './die-shape.js';
	import type { DieSize } from './presets.js';
	import { texts } from './texts.js';

	interface Props {
		sides: DieSize;
		face: number;
		turn: number;
		/** it landed on the user's number: a short glow */
		hit: boolean;
		onroll: () => void;
	}

	let { sides, face, turn, hit, onroll }: Props = $props();

	const gradient = $props.id();
	const shape = $derived(dieShape(sides));

	function keydown(event: KeyboardEvent): void {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		event.stopPropagation();
		onroll();
	}
</script>

{#snippet drawn(item: Shape, part: string, fill?: string)}
	{#if item.kind === 'path'}
		<path class={part} d={item.d} {fill} />
	{:else if item.kind === 'polygon'}
		<polygon class={part} points={item.points} {fill} />
	{:else}
		<rect
			class={part}
			x={item.x}
			y={item.y}
			width={item.size}
			height={item.size}
			rx={item.rx}
			{fill}
		/>
	{/if}
{/snippet}

<div
	class={['die', hit && 'hit']}
	role="button"
	tabindex="0"
	aria-label={texts.rollDie}
	title={texts.tapToRoll}
	style:transform="rotate({turn}deg)"
	onclick={onroll}
	onkeydown={keydown}
>
	<svg viewBox="0 0 100 100" aria-hidden="true">
		<defs>
			<radialGradient id={gradient} cx="35%" cy="28%" r="80%">
				<stop offset="0" class="light" />
				<stop offset="0.5" class="mid" />
				<stop offset="1" class="dark" />
			</radialGradient>
		</defs>
		{@render drawn(shape.body, 'body', `url(#${gradient})`)}
		{#each shape.shades as item, i (i)}
			{@render drawn(item, 'shade')}
		{/each}
		{#each shape.facets as item, i (i)}
			{@render drawn(item, 'facet')}
		{/each}
		<text x="50" y={shape.textY} font-size={shape.fontSize}>{face}</text>
	</svg>
</div>

<style>
	.die {
		--engrave: color-mix(in srgb, var(--gold) 38%, black);
		width: 190px;
		height: 190px;
		cursor: pointer;
		outline: none;
		-webkit-tap-highlight-color: transparent;
		transition: transform 1.25s cubic-bezier(0.2, 0.7, 0.2, 1);
		filter: drop-shadow(0 10px 18px rgb(0 0 0 / 45%));
	}
	.die:focus-visible {
		filter: drop-shadow(0 0 0 var(--gold)) drop-shadow(0 0 6px var(--gold));
	}
	.die.hit {
		animation: hit 0.7s ease-out;
	}
	@keyframes hit {
		40% {
			filter: drop-shadow(0 0 22px var(--gold));
		}
	}
	svg {
		width: 100%;
		height: 100%;
		display: block;
	}
	.light {
		stop-color: color-mix(in srgb, var(--gold) 45%, white);
	}
	.mid {
		stop-color: var(--gold);
	}
	.dark {
		stop-color: color-mix(in srgb, var(--gold) 70%, black);
	}
	.body {
		stroke: var(--engrave);
		stroke-width: 1.2;
		stroke-linejoin: round;
	}
	.facet {
		fill: none;
		stroke: var(--engrave);
		stroke-width: 1;
		opacity: 0.38;
		stroke-linejoin: round;
	}
	.shade {
		fill: color-mix(in srgb, var(--engrave) 16%, transparent);
	}
	text {
		font-weight: 700;
		fill: color-mix(in srgb, var(--gold) 30%, black);
		text-anchor: middle;
		dominant-baseline: central;
		paint-order: stroke;
		stroke: rgb(255 240 200 / 55%);
		stroke-width: 0.8;
	}
	@media (prefers-reduced-motion: reduce) {
		.die {
			transition-duration: 0.01s;
		}
		.die.hit {
			animation: none;
		}
	}
</style>
