<script lang="ts">
	// The random timer's panel on the coin page: the range, quick ranges, the dial (digits, fuse, status), Start / Stop.
	// Mounting it picks up a timer saved before a reload.
	import { onMount } from 'svelte';
	import { Button, ProgressBar } from '@agoldenhub/svelte-components';
	import { Timer } from '@agoldenhub/types';
	import { CALLED_MS, FOCUS_AFTER_MS, QUICK_RANGES } from './presets.js';
	import { type RangePart, randomTimer } from './randomTimer.svelte.js';
	import { texts } from './texts.js';

	const glow = new Timer();
	const focus = new Timer();

	onMount(() => {
		randomTimer.restore();
		return () => {
			glow.stop();
			focus.stop();
		};
	});

	/** you won your call: the panel scrolls into view, glows, and Start gets the focus */
	function callAttention(panel: HTMLElement): void {
		if (!randomTimer.calls) return;
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		panel.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
		// again from the start, when it still glows from the last call
		panel.classList.remove('called');
		panel.getBoundingClientRect(); // a reflow, so the animation starts over
		panel.classList.add('called');
		glow.start(() => {
			panel.classList.remove('called');
		}, CALLED_MS);
		focus.start(
			() => {
				panel.querySelector<HTMLElement>('.start')?.focus({ preventScroll: true });
			},
			calm ? 0 : FOCUS_AFTER_MS
		);
	}

	const fields = [
		{
			label: texts.shortest,
			minutes: { part: 'minM', label: texts.shortestMinutes },
			seconds: { part: 'minS', label: texts.shortestSeconds }
		},
		{
			label: texts.longest,
			minutes: { part: 'maxM', label: texts.longestMinutes },
			seconds: { part: 'maxS', label: texts.longestSeconds }
		}
	] as const satisfies readonly {
		label: string;
		minutes: { part: RangePart; label: string };
		seconds: { part: RangePart; label: string };
	}[];

	function change(part: RangePart, event: Event & { currentTarget: HTMLInputElement }): void {
		randomTimer.setPart(part, Number(event.currentTarget.value));
		// the tidied value, even when it is the same as before (typing -5 over 0)
		event.currentTarget.value = String(randomTimer.range[part]);
	}

	function toggle(): void {
		randomTimer.toggle();
	}

	function stop(): void {
		randomTimer.stop();
	}
</script>

<section class="panel" aria-labelledby="random-heading" {@attach callAttention}>
	<h2 id="random-heading">{texts.heading}</h2>
	<div class="fields">
		{#each fields as field (field.minutes.part)}
			<div class="field">
				<label class="label" for="random-{field.minutes.part}">{field.label}</label>
				<div class="inputs">
					<input
						id="random-{field.minutes.part}"
						type="number"
						min="0"
						inputmode="numeric"
						aria-label={field.minutes.label}
						value={randomTimer.range[field.minutes.part]}
						onchange={(event) => {
							change(field.minutes.part, event);
						}}
					/>
					<span class="unit">{texts.minutesUnit}</span>
					<input
						type="number"
						min="0"
						max="59"
						inputmode="numeric"
						aria-label={field.seconds.label}
						value={randomTimer.range[field.seconds.part]}
						onchange={(event) => {
							change(field.seconds.part, event);
						}}
					/>
					<span class="unit">{texts.secondsUnit}</span>
				</div>
			</div>
		{/each}
	</div>
	<div class="quick" role="group" aria-label={texts.quickRanges}>
		{#each QUICK_RANGES as quick, index (quick.from)}
			<Button
				size="small"
				onclick={() => {
					randomTimer.setQuick(quick);
				}}
			>
				{texts.quick[index]}
			</Button>
		{/each}
	</div>
	<div class={['dial', randomTimer.phase === 'ringing' && 'ring']}>
		<div class="digits">{randomTimer.digits}</div>
		<div class="fuse">
			{#if randomTimer.fuse.mystery}
				<div class="mystery"></div>
			{:else}
				<ProgressBar size="large" width="{randomTimer.fuse.percent}%" />
			{/if}
		</div>
		<p class="status" aria-live="polite">{randomTimer.statusText}</p>
	</div>
	<div class="row">
		<Button variant="gold" class="start" onclick={toggle}>{randomTimer.startLabel}</Button>
		<Button onclick={stop} disabled={randomTimer.phase === 'idle'}>{texts.stop}</Button>
	</div>
</section>

<style>
	.panel {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 16px;
		padding: 18px;
		display: flex;
		flex-direction: column;
		gap: 16px;
		min-width: 0;
		scroll-margin-top: 12px;
	}
	.panel:global(.called) {
		animation: called 1.4s ease-out;
	}
	@keyframes called {
		0%,
		40% {
			border-color: var(--gold);
			box-shadow: 0 0 0 3px var(--gold);
		}
	}
	h2 {
		font-size: 17px;
		margin: 0;
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
		gap: 12px;
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}
	.label {
		font-size: 13px;
		color: var(--muted);
	}
	.inputs {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	input {
		font: inherit;
		min-width: 3.4em;
		width: 100%;
		padding: 7px 6px;
		text-align: center;
		border-radius: 8px;
		border: 1px solid var(--line);
		background: var(--card2);
		color: var(--text);
	}
	.unit {
		color: var(--muted);
		font-size: 14px;
	}
	.quick {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}
	.dial {
		border-radius: 12px;
		background: var(--well);
		border: 1px solid var(--line);
		padding: 22px 16px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
	}
	.dial.ring {
		border-color: var(--gold);
		animation: ring 0.5s ease-in-out infinite alternate;
	}
	@keyframes ring {
		to {
			background: var(--card2);
		}
	}
	.digits {
		font-family: ui-monospace, monospace;
		font-weight: 700;
		font-size: clamp(44px, 7vw, 64px);
		font-variant-numeric: tabular-nums;
		letter-spacing: 1px;
	}
	.fuse {
		width: 100%;
	}
	.mystery {
		height: 8px;
		border-radius: 6px;
		background: repeating-linear-gradient(90deg, var(--gold) 0 10px, var(--line) 10px 20px);
		animation: crawl 1s linear infinite;
	}
	@keyframes crawl {
		to {
			background-position: 20px 0;
		}
	}
	.status {
		font-size: 14px;
		color: var(--muted);
		text-align: center;
		min-height: 20px;
		margin: 0;
	}
	.row {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.panel:global(.called) {
			animation: none;
			border-color: var(--gold);
		}
		.dial.ring,
		.mystery {
			animation: none;
		}
	}
</style>
