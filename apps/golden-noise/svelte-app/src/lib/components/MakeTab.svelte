<script lang="ts">
	// The Make tab, in the released app's order: the sound, history, shape and character, length and file, speakers.
	import { FileCard } from '#lib/components/file/index.js';
	import { HistoryCard } from '#lib/components/history/index.js';
	import { ShapeCard, SoundCard } from '#lib/components/sound/index.js';
	import { SpeakersCard } from '#lib/components/speakers/index.js';
	import { tabs } from '#lib/state/index.js';
	import { texts } from './texts.js';
</script>

<div class="tab" hidden={tabs.current !== 'make'}>
	<p class="lead">{texts.lead}</p>
	<SoundCard />
	<HistoryCard />
	<ShapeCard />
	<FileCard />
	<SpeakersCard />
</div>

<style>
	.tab {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.lead {
		margin: 0;
		color: var(--muted);
	}
</style>
