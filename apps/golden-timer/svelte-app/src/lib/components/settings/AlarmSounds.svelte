<script lang="ts">
	// Settings → Alarm sounds: the beeps or the list of added sounds (play order, the one that rings next, move up or
	// down, remove), "Add sounds" (several files at once), "▶ Test" (plays the one that rings next) and, with two
	// sounds or more, whether they play in order or at random.
	import { Button, SegmentedControl, SettingRow } from '@agoldenhub/svelte-components';
	import {
		alarmSounds,
		MAX_SOUNDS,
		type SoundOrder,
		timesUp
	} from '#lib/components/timesup/index.js';
	import { addSounds, type Skipped } from './actions.js';
	import { texts } from './texts.js';

	const ORDERS = ['order', 'random'] as const satisfies readonly SoundOrder[];
	const orderOptions = ORDERS.map((value) => ({ value, label: texts.orders[value] }));

	let input: HTMLInputElement | undefined = $state();
	/** the files of the last pick that were not added */
	let skipped = $state.raw<readonly Skipped[]>([]);

	const sounds = $derived(alarmSounds.list);
	const several = $derived(sounds.length > 1);
	const notAdded = $derived(
		skipped.length
			? texts.notAdded(
					skipped.map((each) => texts.skipped[each.reason](each.name, MAX_SOUNDS)).join(', ')
				)
			: ''
	);

	async function picked(event: Event & { currentTarget: HTMLInputElement }): Promise<void> {
		const files = [...(event.currentTarget.files ?? [])];
		event.currentTarget.value = '';
		if (files.length) skipped = await addSounds(files);
	}

	function setOrder(order: SoundOrder): void {
		alarmSounds.setOrder(order);
	}
</script>

<SettingRow title={texts.sounds.title} hint={texts.sounds.hint}>
	<span class="controls">
		{#if !sounds.length}<span class="muted">{alarmSounds.label}</span>{/if}
		<Button
			size="small"
			disabled={!alarmSounds.ready || alarmSounds.full}
			title={alarmSounds.full ? texts.addSoundsFull(MAX_SOUNDS) : undefined}
			onclick={() => input?.click()}
		>
			{texts.addSounds}
		</Button>
		<Button
			size="small"
			onclick={() => {
				timesUp.test();
			}}
		>
			{timesUp.testing ? texts.stopTest : texts.test}
		</Button>
		<input
			bind:this={input}
			type="file"
			accept="audio/*"
			multiple
			hidden
			aria-label={texts.addSounds}
			onchange={picked}
		/>
	</span>
</SettingRow>
<p class="small bad" aria-live="polite">{notAdded}</p>

{#if sounds.length}
	<ol class="list" aria-label={texts.soundList}>
		{#each sounds as sound, index (sound.id)}
			{@const next = several && sound.id === alarmSounds.next}
			<li class={{ next }}>
				{#if several}<span class="muted">{index + 1}.</span>{/if}
				<span class="name" title={sound.name}>{sound.name}</span>
				{#if next}<span class="tag small">{texts.ringsNext}</span>{/if}
				<span class="buttons">
					{#if several}
						<Button
							variant="mini"
							aria-label={texts.moveUp(sound.name)}
							disabled={index === 0}
							onclick={() => {
								alarmSounds.move(sound.id, -1);
							}}
						>
							↑
						</Button>
						<Button
							variant="mini"
							aria-label={texts.moveDown(sound.name)}
							disabled={index === sounds.length - 1}
							onclick={() => {
								alarmSounds.move(sound.id, 1);
							}}
						>
							↓
						</Button>
						<Button
							variant="mini"
							aria-label={texts.ringNextLabel(sound.name)}
							disabled={next}
							onclick={() => {
								alarmSounds.setNext(sound.id);
							}}
						>
							{texts.ringNext}
						</Button>
					{/if}
					<Button
						variant="mini"
						aria-label={texts.removeSound(sound.name)}
						onclick={() => {
							alarmSounds.remove(sound.id);
						}}
					>
						✕
					</Button>
				</span>
			</li>
		{/each}
	</ol>
{/if}

{#if several}
	<SettingRow title={texts.order.title} hint={texts.order.hint}>
		<SegmentedControl
			label={texts.order.title}
			options={orderOptions}
			value={alarmSounds.order}
			onselect={setOrder}
		/>
	</SettingRow>
{/if}

<style>
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	p:empty {
		display: none;
	}
	p {
		margin: 0 0 6px;
		overflow-wrap: anywhere;
	}
	.list {
		margin: 0 0 6px;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 8px;
		padding: 4px 8px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--card2);
	}
	li.next {
		border-color: var(--gold);
	}
	.name {
		flex: 1 1 120px;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.tag {
		color: var(--gold);
		font-weight: 600;
	}
	.buttons {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 4px;
		margin-left: auto;
	}
</style>
