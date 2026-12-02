<script lang="ts">
	// The Settings tab: the random timer, when time's up, while a timer runs, the log, display. Each switch shows the
	// saved value and saves a change through the module that owns it.
	import { Card } from '@agoldenhub/svelte-components';
	import { randomTimer } from '#lib/components/random/index.js';
	import { keepAwake, timesUp } from '#lib/components/timesup/index.js';
	import { logPrefs } from '#lib/state/index.js';
	import AlarmSounds from './AlarmSounds.svelte';
	import AlarmVolume from './AlarmVolume.svelte';
	import DisplayCard from './DisplayCard.svelte';
	import SwitchRow from './SwitchRow.svelte';
	import { texts } from './texts.js';
</script>

<div class="settings">
	<Card heading={texts.randomCard}>
		<SwitchRow
			{...texts.hide}
			checked={randomTimer.hide}
			onswitch={(on: boolean) => {
				randomTimer.setHide(on);
			}}
		/>
		<SwitchRow
			{...texts.repeat}
			checked={randomTimer.range.repeat}
			onswitch={(on: boolean) => {
				randomTimer.setRepeat(on);
			}}
		/>
		<SwitchRow
			{...texts.auto}
			checked={randomTimer.auto}
			onswitch={(on: boolean) => {
				randomTimer.setAuto(on);
			}}
		/>
	</Card>
	<Card heading={texts.timesUpCard}>
		<SwitchRow
			{...texts.flash}
			checked={timesUp.flash}
			onswitch={(on: boolean) => {
				timesUp.setFlash(on);
			}}
		/>
		<AlarmSounds />
		<AlarmVolume />
	</Card>
	<Card heading={texts.runningCard}>
		<SwitchRow
			{...texts.awake}
			checked={keepAwake.enabled}
			onswitch={(on: boolean) => {
				keepAwake.setEnabled(on);
			}}
		/>
	</Card>
	<Card heading={texts.logCard}>
		<SwitchRow
			{...texts.groupDay}
			checked={logPrefs.groupDay}
			onswitch={(on: boolean) => {
				logPrefs.setGroupDay(on);
			}}
		/>
		<SwitchRow
			{...texts.notes}
			checked={logPrefs.notes}
			onswitch={(on: boolean) => {
				logPrefs.setNotes(on);
			}}
		/>
	</Card>
	<DisplayCard />
</div>

<style>
	.settings {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
