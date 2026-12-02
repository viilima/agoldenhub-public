<script lang="ts">
	import { overlays } from '#lib/state/index.js';
	import { ConfirmDialog } from '@agoldenhub/svelte-components';
</script>

<!-- "Run <app> as administrator?" -->
{#if overlays.adminQuestion}
	{@const question = overlays.adminQuestion}
	<ConfirmDialog
		title={`Run ${question.name} as administrator?`}
		confirmText="Turn it on"
		onanswer={(yes: boolean) => {
			question.respond(yes);
		}}
	>
		<div class="can">
			<b>As administrator, {question.name} can also:</b>
			<ul>
				{#each question.can as line, index (index)}<li>{line}</li>{/each}
			</ul>
		</div>
		<p class="intro">What this does:</p>
		<ul>
			<li>
				Windows asks for permission (its own prompt) every time aGoldenHub opens {question.name}.
				Nothing runs as administrator without a Yes there.
			</li>
			<li>
				Then {question.name} has full access to this PC: it can change any file and setting, Windows'
				own included, and anything it starts runs as administrator too.
			</li>
			<li>
				Only when opened from aGoldenHub. Opened another way (Start menu, its file) it runs
				normally.
			</li>
			<li>
				Dragging files into it from normal windows may not work, and files it makes in protected
				places may belong to the administrators.
			</li>
			<li>If it's already open, close it first: the next open is the one that asks.</li>
		</ul>
		<p class="muted small last">Turn it off any time on its card.</p>
	</ConfirmDialog>
{/if}

<style>
	ul {
		margin: 6px 0 12px;
		padding-left: 20px;
	}
	li {
		margin: 3px 0;
	}
	.can {
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 10px 12px;
		margin: 0 0 12px;
		background: var(--card2);
	}
	.can b {
		color: var(--gold);
	}
	.intro {
		margin: 0 0 4px;
	}
	.last {
		margin: 0;
	}
</style>
