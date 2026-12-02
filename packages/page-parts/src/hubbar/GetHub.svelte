<script lang="ts">
	// "Get aGoldenHub": aGoldenHub's page, opened in the browser (every aGolden host sends a new window there).
	import { HUB_ICON, HUB_URL } from './apps.js';
	import { hubBarTexts as texts } from './texts.js';
</script>

<button
	type="button"
	class="get"
	title={`${texts.get} (${HUB_URL.replace(/^https:\/\//, '')})`}
	onclick={() => {
		window.open(HUB_URL, '_blank', 'noopener');
	}}
>
	<img src={HUB_ICON} alt="" width="18" height="18" />
	<span class="t">{texts.get}</span>
</button>

<style>
	.get {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 6px 10px;
		border-radius: 6px;
		border: 1px solid var(--gold);
		background: color-mix(in srgb, var(--gold) 14%, transparent);
		color: var(--gold);
		font: inherit;
		font-weight: 700;
		white-space: nowrap;
		cursor: pointer;
	}
	.get:hover {
		background: color-mix(in srgb, var(--gold) 26%, transparent);
	}
	@media (max-width: 360px) {
		.t {
			display: none;
		}
	}
</style>
