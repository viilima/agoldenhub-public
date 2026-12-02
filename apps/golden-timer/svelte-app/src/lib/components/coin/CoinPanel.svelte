<script lang="ts">
	// The "Coin flip" / "Dice roll" panel: coin or die, the result, the user's call, the buttons, the flip sound and
	// the stats. When the call comes up it asks `oncallwon` (the random timer) and shows its answer.
	import { on } from 'svelte/events';
	import { Button, Card, SegmentedControl } from '@agoldenhub/svelte-components';
	import {
		type OnCallWon,
		bestOfThree,
		flip,
		flipOrRoll,
		prepareSound,
		resetStats,
		roll
	} from './actions.js';
	import { type Result, coin } from './coin.svelte.js';
	import CoinFace from './CoinFace.svelte';
	import Die from './Die.svelte';
	import { COIN, SIDES } from './presets.js';
	import { type Call, isSides } from './saved.js';
	import SoundPicker from './SoundPicker.svelte';
	import { texts } from './texts.js';

	interface Props {
		oncallwon: OnCallWon;
		/** the random timer starts by itself when the call comes up (only changes the hint before a result) */
		autostart?: boolean;
	}

	let { oncallwon, autostart = false }: Props = $props();

	const sideOptions = SIDES.map((sides) => ({
		value: String(sides),
		label: sides === COIN ? texts.coin : texts.die(sides)
	}));
	const callOptions: { value: Call; label: string }[] = [
		{ value: '', label: texts.off },
		{ value: 'H', label: texts.side.H },
		{ value: 'T', label: texts.side.T }
	];

	const numbers = $derived(Array.from({ length: coin.dice.sides }, (_, i) => i + 1));

	function resultText(result: Result): string {
		switch (result.kind) {
			case 'side':
				return texts.side[result.side];
			case 'busy':
				return texts.flipping;
			case 'score':
				return texts.score(result.h, result.t);
			case 'wins':
				return texts.wins(result.side, result.won, result.lost);
			case 'die':
				return texts.die(result.sides);
			case 'rolled':
				return texts.rolled(result.n);
			case 'cleared':
				return texts.cleared;
		}
	}

	function idleHint(): string {
		const sides = coin.dice.sides;
		if (sides !== COIN) {
			if (!coin.pick) return texts.pickNumber(sides);
			return autostart ? texts.numberStarts(sides, coin.pick) : texts.numberGoes(sides, coin.pick);
		}
		if (!coin.call) return texts.pickSide;
		return autostart ? texts.sideStarts(coin.call) : texts.sideAutoOff(coin.call);
	}

	const hint = $derived.by(() => {
		const outcome = coin.outcome;
		if (!outcome) return { text: idleHint(), hit: false };
		switch (outcome.kind) {
			case 'won':
				if (outcome.outcome === 'started') return { text: texts.wonStarted, hit: true };
				if (outcome.outcome === 'ready') return { text: texts.wonReady, hit: true };
				return { text: texts.wonBusy, hit: false };
			case 'missSide':
				return { text: texts.missSide(resultText(outcome.result)), hit: false };
			case 'missNumber':
				return { text: texts.missNumber(outcome.n, outcome.pick), hit: false };
		}
	});

	const streakText = $derived(
		coin.streak ? texts.streakValue(coin.streak.count, coin.streak.side) : texts.none
	);
	const hitsText = $derived(
		coin.diceStats.hits === null ? texts.none : texts.hits(coin.diceStats.hits, coin.pick)
	);
	const averageText = $derived(
		coin.diceStats.average === null ? texts.none : coin.diceStats.average.toFixed(1)
	);

	function chooseSides(value: string): void {
		const sides = Number(value);
		if (isSides(sides)) coin.setSides(sides);
	}

	// the first touch anywhere wakes the audio and decodes the sound, so the first flip is heard at once
	$effect(() => on(document, 'pointerdown', prepareSound, { once: true }));
</script>

<Card class="coin-panel" aria-labelledby="coin-title">
	<h2 id="coin-title">{coin.isDice ? texts.diceTitle : texts.coinTitle}</h2>

	<div class="pick-with">
		<span class="label">{texts.flipOrRoll}</span>
		<SegmentedControl
			options={sideOptions}
			value={String(coin.dice.sides)}
			onselect={chooseSides}
			label={texts.coinOrDice}
		/>
	</div>

	<div class="stage">
		{#if coin.dice.sides === COIN}
			<CoinFace turn={coin.coinTurn} onflip={() => void flip(oncallwon)} />
		{:else}
			<Die
				sides={coin.dice.sides}
				face={coin.dieFace}
				turn={coin.dieTurn}
				hit={coin.dieHit}
				onroll={() => void roll(oncallwon)}
			/>
		{/if}
	</div>

	<div class="result" aria-live="polite">{resultText(coin.result)}</div>

	<div class="call">
		<span class="label">{coin.isDice ? texts.yourNumber : texts.yourCall}</span>
		{#if coin.isDice}
			<div class="numbers" role="group" aria-label={texts.yourNumber}>
				<button
					type="button"
					class="off"
					aria-pressed={!coin.pick}
					onclick={() => {
						coin.setPick(0);
					}}
				>
					{texts.off}
				</button>
				{#each numbers as n (n)}
					<button
						type="button"
						aria-pressed={coin.pick === n}
						onclick={() => {
							coin.setPick(n);
						}}
					>
						{n}
					</button>
				{/each}
			</div>
		{:else}
			<SegmentedControl
				options={callOptions}
				value={coin.call}
				onselect={(call: Call) => {
					coin.setCall(call);
				}}
				label={texts.yourCall}
			/>
		{/if}
		<span class={['hint', hint.hit && 'hit']}>{hint.text}</span>
	</div>

	<div class="row">
		<Button variant="gold" onclick={() => void flipOrRoll(oncallwon)}>
			{coin.isDice ? texts.roll(coin.dice.sides) : texts.flip}
		</Button>
		{#if !coin.isDice}
			<Button disabled={coin.bestOfRunning} onclick={() => void bestOfThree(oncallwon)}>
				{texts.bestOf}
			</Button>
		{/if}
		<Button disabled={coin.busy || coin.bestOfRunning} onclick={resetStats}>
			{texts.resetStats}
		</Button>
	</div>

	<SoundPicker />

	{#if coin.isDice}
		<dl class="stats">
			<div>
				<dt>{texts.rolls}</dt>
				<dd>{coin.diceStats.rolls}</dd>
			</div>
			<div>
				<dt>{texts.yourNumber}</dt>
				<dd>{hitsText}</dd>
			</div>
			<div>
				<dt>{texts.average}</dt>
				<dd>{averageText}</dd>
			</div>
		</dl>
	{:else}
		<dl class="stats">
			<div>
				<dt>{texts.heads}</dt>
				<dd>{coin.coin.h}</dd>
			</div>
			<div>
				<dt>{texts.tails}</dt>
				<dd>{coin.coin.t}</dd>
			</div>
			<div>
				<dt>{texts.streak}</dt>
				<dd>{streakText}</dd>
			</div>
		</dl>
	{/if}
</Card>

<style>
	:global(.coin-panel) {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	h2 {
		font-size: 17px;
		margin: 0;
	}
	.label {
		font-size: 12px;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.pick-with,
	.call {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
	}
	.pick-with :global(div) {
		flex-wrap: wrap;
		justify-content: center;
		max-width: 100%;
	}
	.stage {
		display: grid;
		place-items: center;
		height: 240px;
		perspective: 900px;
		touch-action: manipulation;
	}
	.result {
		text-align: center;
		font-size: 26px;
		font-weight: 700;
		min-height: 34px;
	}
	.numbers {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		max-width: 330px;
	}
	.numbers button {
		font: inherit;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		min-width: 42px;
		padding: 8px 0;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--card2);
		color: var(--muted);
		cursor: pointer;
	}
	.numbers button.off {
		padding: 8px 12px;
	}
	.numbers button[aria-pressed='true'] {
		background: var(--gold);
		border-color: var(--gold);
		color: var(--ink);
	}
	.hint {
		font-size: 13px;
		color: var(--muted);
		text-align: center;
	}
	.hint.hit {
		color: var(--gold);
		font-weight: 600;
	}
	.row {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
		align-items: center;
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 10px;
		margin: 0;
	}
	.stats div {
		border-top: 1px solid var(--line);
		padding-top: 8px;
		min-width: 0;
	}
	dt {
		font-size: 12px;
		color: var(--muted);
	}
	dd {
		margin: 0;
		font-size: 22px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}
</style>
