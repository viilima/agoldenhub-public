<script lang="ts">
	// "Running": the random timer while it goes (driven through randomTimer), then every custom timer running, paused or
	// ringing, and each alarm's countdown to its set time (no pause or +1 min; Cancel turns the alarm off). What is
	// left comes from the one clock.
	import { Button, Card } from '@agoldenhub/svelte-components';
	import { categories, clock, timerLog } from '#lib/state/index.js';
	import { randomTimer } from '#lib/components/random/index.js';
	import { formatMs } from '#lib/components/random/index.js';
	import { leftMs, leftPercent, sameDay, shownEnd } from './model.js';
	import type { ActiveTimer } from './saved.js';
	import { texts } from './texts.js';
	import TimerCard from './TimerCard.svelte';
	import { timers } from './timers.svelte.js';

	const RANDOM_CATEGORY = 'random';

	const randomEntry = $derived(timerLog.get(randomTimer.logId));
	const randomGoing = $derived(randomTimer.phase !== 'idle');

	const randomDetail = $derived.by(() => {
		const of = texts.of(formatMs(randomTimer.total));
		const end = shownEnd(randomEntry, randomTimer.total, randomTimer.endAt);
		if (randomTimer.phase === 'ringing') return texts.finishedAt(end);
		if (randomTimer.hide) return texts.secretLength;
		if (randomTimer.phase === 'paused') return `${texts.paused} · ${of}`;
		return `${of} · ${texts.estDone(end)}`;
	});

	function detail(t: ActiveTimer): string {
		const end = shownEnd(timerLog.get(t.id), t.dur, t.endAt);
		const of = texts.of(formatMs(t.dur));
		if (t.state === 'ringing') return texts.finishedAt(t.alarm === undefined ? end : t.endAt);
		if (t.alarm !== undefined) return texts.rings(t.endAt, !sameDay(t.endAt, clock.now));
		if (t.state === 'paused') return `${texts.paused} · ${of}`;
		return `${of} · ${texts.estDone(end)}`;
	}
</script>

<Card aria-labelledby="timers-running-title">
	<h2 id="timers-running-title">{texts.runningTitle}</h2>
	{#if randomGoing || timers.shown.length}
		<ul>
			{#if randomGoing}
				<TimerCard
					name={randomEntry?.label ?? texts.randomTitle}
					color={categories.color(randomEntry?.cat ?? RANDOM_CATEGORY)}
					phase={randomTimer.phase === 'idle' ? 'running' : randomTimer.phase}
					digits={randomTimer.phase === 'ringing' ? texts.doneBig : randomTimer.digits}
					detail={randomDetail}
					percent={randomTimer.fuse.percent}
					mystery={randomTimer.fuse.mystery}
					source={texts.fromCoinPage}
				>
					{#if randomTimer.phase === 'ringing'}
						<Button
							variant="gold"
							onclick={() => {
								randomTimer.stop();
							}}
						>
							{texts.dismiss}
						</Button>
					{:else}
						{#if randomTimer.phase === 'running'}
							<Button
								onclick={() => {
									randomTimer.pause();
								}}
							>
								{texts.pause}
							</Button>
						{:else}
							<Button
								onclick={() => {
									randomTimer.resume();
								}}
							>
								{texts.resume}
							</Button>
						{/if}
						<Button
							onclick={() => {
								randomTimer.addMinute();
							}}
						>
							{texts.addMinute}
						</Button>
						<Button
							onclick={() => {
								randomTimer.stop();
							}}
						>
							{texts.stop}
						</Button>
					{/if}
				</TimerCard>
			{/if}
			{#each timers.shown as t (t.id)}
				<TimerCard
					name={t.label}
					color={categories.color(t.cat)}
					phase={t.state}
					digits={t.state === 'ringing' ? texts.doneBig : formatMs(leftMs(t, clock.now))}
					detail={detail(t)}
					percent={leftPercent(t, clock.now)}
				>
					{#if t.state === 'ringing'}
						<Button
							variant="gold"
							onclick={() => {
								timers.dismiss(t.id);
							}}
						>
							{texts.dismiss}
						</Button>
						{#if t.alarm === undefined}
							<Button
								onclick={() => {
									timers.again(t.id);
								}}
							>
								{texts.again}
							</Button>
						{/if}
					{:else if t.alarm !== undefined}
						<Button
							onclick={() => {
								timers.cancel(t.id);
							}}
						>
							{texts.turnOffAlarm}
						</Button>
					{:else}
						{#if t.state === 'running'}
							<Button
								onclick={() => {
									timers.pause(t.id);
								}}
							>
								{texts.pause}
							</Button>
						{:else}
							<Button
								onclick={() => {
									timers.resume(t.id);
								}}
							>
								{texts.resume}
							</Button>
						{/if}
						<Button
							onclick={() => {
								timers.addMinute(t.id);
							}}
						>
							{texts.addMinute}
						</Button>
						<Button
							onclick={() => {
								timers.cancel(t.id);
							}}
						>
							{texts.cancel}
						</Button>
					{/if}
				</TimerCard>
			{/each}
		</ul>
	{:else}
		<p class="muted small">{texts.empty}</p>
	{/if}
</Card>

<style>
	h2 {
		font-size: 17px;
		margin: 0 0 12px;
	}
	ul {
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	p {
		margin: 0;
	}
</style>
