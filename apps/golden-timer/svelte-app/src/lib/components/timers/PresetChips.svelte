<script lang="ts">
	// The saved presets as chips: a tap starts one, × removes it.
	import { categories } from '#lib/state/index.js';
	import { formatMs } from '#lib/components/random/index.js';
	import { texts } from './texts.js';
	import { timers } from './timers.svelte.js';
</script>

{#if timers.presets.length}
	<div class="field">
		<span class="label" id="timers-presets-label">{texts.presets}</span>
		<ul class="chips" aria-labelledby="timers-presets-label">
			{#each timers.presets as preset (preset.id)}
				<li class="chip">
					<button
						type="button"
						class="go"
						aria-label={texts.startPreset(preset.label)}
						onclick={() => {
							timers.startPreset(preset.id);
						}}
					>
						<span class="dot" style:background={categories.color(preset.cat)}></span>
						{preset.label} · {formatMs(preset.dur)}
					</button>
					<button
						type="button"
						class="x"
						aria-label={texts.removePreset(preset.label)}
						onclick={() => {
							timers.removePreset(preset.id);
						}}
					>
						×
					</button>
				</li>
			{/each}
		</ul>
	</div>
{/if}

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--card2);
		min-width: 0;
	}
	.chip button {
		font: inherit;
		font-size: 13px;
		font-weight: 600;
		background: none;
		border: 0;
		color: var(--text);
		cursor: pointer;
	}
	.go {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 6px 4px 6px 12px;
		overflow-wrap: anywhere;
		text-align: left;
	}
	.x {
		padding: 6px 10px 6px 6px;
		color: var(--muted);
	}
	.chip:hover {
		border-color: var(--gold);
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
	}
</style>
