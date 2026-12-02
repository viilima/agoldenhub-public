<script lang="ts">
	// One alarm in the list: its time, name, days and next ring, its switch, and Delete (the second tap deletes).
	import { onDestroy } from 'svelte';
	import { Button, PressToConfirm, Switch } from '@agoldenhub/svelte-components';
	import { clock } from '#lib/state/index.js';
	import { alarms } from './alarms.svelte.js';
	import { orderedDays, repeatName } from './model.js';
	import { CONFIRM_MS } from './presets.js';
	import type { Alarm } from './saved.js';
	import { texts } from './texts.js';

	let { alarm }: { alarm: Alarm } = $props();

	const confirm = new PressToConfirm(2, CONFIRM_MS);
	onDestroy(() => {
		confirm.disarm();
	});

	const name = $derived(alarm.name || texts.unnamed);
	const days = $derived.by(() => {
		const named = repeatName(alarm.days);
		return named
			? texts.repeat[named]
			: orderedDays(alarm.days)
					.map((d) => texts.days[d])
					.join(' ');
	});
	const next = $derived(alarms.next(alarm, clock.now));
</script>

<li class={['alarm', !alarm.on && 'off']} aria-label="{name} {alarm.time}">
	<span class="time">{alarm.time}</span>
	<div class="what">
		<b>{name}</b>
		<small class="muted">{days}{next === null ? '' : ` · ${texts.next(next)}`}</small>
	</div>
	<Switch
		small
		label={texts.switchOn(name, alarm.time)}
		bind:checked={
			() => alarm.on,
			(on) => {
				alarms.setOn(alarm.id, on);
			}
		}
	/>
	<Button
		variant="mini"
		aria-label={confirm.isArmed ? undefined : texts.remove(name, alarm.time)}
		onclick={() => {
			if (confirm.press()) alarms.remove(alarm.id);
		}}
	>
		{confirm.isArmed ? texts.tapAgain : '✕'}
	</Button>
</li>

<style>
	.alarm {
		list-style: none;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 0;
		border-top: 1px solid var(--line);
		min-width: 0;
	}
	.time {
		font-size: 24px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		min-width: 76px;
	}
	.what {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.off .time,
	.off .what {
		opacity: 0.55;
	}
</style>
