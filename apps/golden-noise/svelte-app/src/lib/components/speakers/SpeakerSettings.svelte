<script lang="ts">
	// Settings → Speakers (bass safety, keeping Randomize / Nudge safe, the per-setting holds) and Settings → Claude
	// (the shared key card, with the lookup's model). Everything starts off.
	import { ClaudeCard, SettingRow, Switch, Button, Card } from '@agoldenhub/svelte-components';
	import { speakers } from '#lib/state/index.js';
	import { setAllHolds, setHold } from './actions.js';
	import { claudeKey } from './key.js';
	import { LIMITED_KEYS, MODELS } from './presets.js';
	import { texts } from './texts.js';

	let { heading = true }: { heading?: boolean } = $props();
</script>

<Card heading={heading ? texts.settingsHeading : undefined}>
	<SettingRow title={texts.safeBass} hint={texts.safeBassWhy}>
		<Switch
			label={texts.safeBass}
			checked={speakers.safeBass}
			onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
				speakers.setSafeBass(event.currentTarget.checked);
			}}
		/>
	</SettingRow>
	<SettingRow title={texts.keepSafe} line>
		<Switch
			label={texts.keepSafe}
			checked={speakers.keepSafe}
			onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
				speakers.setKeepSafe(event.currentTarget.checked);
			}}
		/>
	</SettingRow>
	{#if speakers.inUse}
		<p class="hint">{texts.holdsWhy}</p>
		<div class="row">
			{#each LIMITED_KEYS as key (key)}
				<label class="hold">
					<input
						type="checkbox"
						checked={speakers.holds[key]}
						onchange={(event: Event & { currentTarget: HTMLInputElement }) => {
							setHold(key, event.currentTarget.checked);
						}}
					/>
					{texts.limitNames[key]}
				</label>
			{/each}
		</div>
		<div class="row">
			<Button
				size="small"
				onclick={() => {
					setAllHolds(true);
				}}
			>
				{texts.lockAll}
			</Button>
			<Button
				size="small"
				onclick={() => {
					setAllHolds(false);
				}}
			>
				{texts.unlockAll}
			</Button>
		</div>
	{/if}
</Card>

<ClaudeCard claudeKey={claudeKey()} {heading}>
	<SettingRow title={texts.model}>
		<select
			aria-label={texts.model}
			value={speakers.model}
			onchange={(event: Event & { currentTarget: HTMLSelectElement }) => {
				speakers.setModel(event.currentTarget.value);
			}}
		>
			{#each MODELS as model (model.id)}
				<option value={model.id}>{model.label}</option>
			{/each}
		</select>
	</SettingRow>
	<p class="hint">{texts.keyWhy}</p>
</ClaudeCard>

<style>
	.hold {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 0.86rem;
	}
	select {
		padding: 6px 8px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--card2);
		color: var(--text);
		font: inherit;
	}
</style>
