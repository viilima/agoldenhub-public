<script lang="ts">
	// One Settings switch: its name and hint on the left, the switch on the right. The switch shows `checked` and hands
	// a change to `onswitch`, which saves it through the module that owns the setting.
	import { SettingRow, Switch } from '@agoldenhub/svelte-components';

	interface Props {
		title: string;
		hint: string;
		checked: boolean;
		onswitch: (on: boolean) => void;
	}

	let { title, hint, checked, onswitch }: Props = $props();
</script>

<SettingRow {title} {hint}>
	<Switch
		label={title}
		bind:checked={
			() => checked,
			(on) => {
				onswitch(on);
			}
		}
	/>
</SettingRow>
