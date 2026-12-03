<script lang="ts">
	// One of the other aGolden apps: its icon, name and one line. Fades to the next one when the bar rolls on.
	import type { BarApp } from './apps.js';
	import { appLine } from './hubBar.svelte.js';

	let { app }: { app: BarApp } = $props();
</script>

{#key app.name}
	<span class="app" title={`${app.name} · ${appLine(app)}`}>
		<img src={app.icon} alt="" width="24" height="24" />
		<b>{app.name}</b>
		<span class="line">{appLine(app)}</span>
	</span>
{/key}

<style>
	.app {
		flex: 1 1 auto;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 8px;
		animation: in 0.35s;
	}
	img {
		flex: none;
		border-radius: 4px;
	}
	b {
		flex: none;
		white-space: nowrap;
	}
	.line {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
	}
	@keyframes in {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.app {
			animation: none;
		}
	}
</style>
