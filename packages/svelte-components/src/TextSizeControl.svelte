<script lang="ts">
	// The text size control every aGolden page shows in Settings: A− / the size / A+, a click on the size going back
	// to 100%. Controlled: the page's text size state (@agoldenhub/page textSize) gives `percent` and does the changes.
	interface Props {
		/** what shows between the buttons, e.g. "110%" */
		percent: string;
		onsmaller: () => void;
		onbigger: () => void;
		/** back to 100% */
		onreset: () => void;
		smallerLabel?: string;
		biggerLabel?: string;
		resetTitle?: string;
	}

	let {
		percent,
		onsmaller,
		onbigger,
		onreset,
		smallerLabel = 'Smaller text',
		biggerLabel = 'Bigger text',
		resetTitle = 'Back to 100%'
	}: Props = $props();
</script>

<div class="text-size">
	<button type="button" aria-label={smallerLabel} onclick={onsmaller}>A−</button>
	<!-- a plain span, as it has always been: a click shortcut next to the two buttons -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<span class="percent" title={resetTitle} onclick={onreset}>{percent}</span>
	<button type="button" aria-label={biggerLabel} onclick={onbigger}>A+</button>
</div>

<style>
	.text-size {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		margin: 0;
		padding: 6px 10px;
		font:
			600 13px/1.2 system-ui,
			sans-serif;
		width: max-content;
		max-width: 100%;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: transparent;
	}
	button {
		all: unset;
		cursor: pointer;
		min-width: 34px;
		height: 30px;
		padding: 0 8px;
		border-radius: 999px;
		text-align: center;
		font-weight: 800;
		color: #17120b;
		background: linear-gradient(#f6cd70, #d49a3e);
	}
	button:active {
		transform: scale(0.95);
	}
	.percent {
		min-width: 44px;
		text-align: center;
		color: var(--text);
	}
</style>
