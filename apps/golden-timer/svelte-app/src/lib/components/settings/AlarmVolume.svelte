<script lang="ts">
	// Settings → Alarm volume: a slider in steps of VOLUME_STEP percent, heard at once even while it rings. Where the
	// host rings alarms itself (Android), a hint says at which volume.
	import { SettingRow } from '@agoldenhub/svelte-components';
	import { host } from '#lib/components/native/index.js';
	import { timesUp, VOLUME_MAX, VOLUME_MIN, VOLUME_STEP } from '#lib/components/timesup/index.js';
	import { texts } from './texts.js';

	function slid(event: Event & { currentTarget: HTMLInputElement }): void {
		timesUp.setVolume(Number(event.currentTarget.value));
	}
</script>

<SettingRow title={texts.volume.title} hint={texts.volume.hint}>
	<span class="volume">
		<input
			type="range"
			min={VOLUME_MIN}
			max={VOLUME_MAX}
			step={VOLUME_STEP}
			value={timesUp.volume}
			aria-label={texts.volume.title}
			oninput={slid}
		/>
		<output>{texts.percent(timesUp.volume)}</output>
	</span>
</SettingRow>
{#if host.offers('alarms')}
	<p class="small muted">{texts.volumeAndroid}</p>
{/if}

<style>
	p {
		margin: 0 0 6px;
	}
	.volume {
		display: flex;
		align-items: center;
		gap: 10px;
		flex: 1 1 200px;
		min-width: 0;
	}
	input {
		flex: 1 1 140px;
		min-width: 0;
		accent-color: var(--gold);
	}
	output {
		min-width: 48px;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
</style>
