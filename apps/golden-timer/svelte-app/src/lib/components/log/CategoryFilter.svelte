<script lang="ts">
	// The category filter: a button naming what is shown ("All categories", one name, "3 categories") that opens a menu of
	// checkboxes with "Show all" and "Done". A click outside or Escape closes it.
	import { categories } from '#lib/state/index.js';
	import { logView } from './logView.svelte.js';
	import { knownCats } from './model.js';
	import { texts } from './texts.js';

	let open = $state(false);
	let wrap = $state<HTMLDivElement>();
	let button = $state<HTMLButtonElement>();

	const picked = $derived(knownCats(logView.cats, categories.list));
	const first = $derived(picked[0]);
	const label = $derived(
		first === undefined
			? texts.allCategories
			: picked.length === 1
				? categories.byId(first).name
				: texts.someCategories(picked.length)
	);

	function close(focus: boolean): void {
		open = false;
		if (focus) button?.focus();
	}

	function pick(id: string, on: boolean): void {
		logView.setCats(on ? [...picked, id] : picked.filter((c) => c !== id));
	}

	function outside(event: MouseEvent): void {
		if (open && event.target instanceof Node && !wrap?.contains(event.target)) close(false);
	}

	function escape(event: KeyboardEvent): void {
		if (open && event.key === 'Escape') close(true);
	}
</script>

<svelte:document onclick={outside} onkeydown={escape} />

<div class="pick" bind:this={wrap}>
	<button
		type="button"
		class={['open', picked.length && 'on']}
		aria-haspopup="true"
		aria-expanded={open}
		aria-label={texts.catFilter}
		bind:this={button}
		onclick={() => {
			open = !open;
		}}
	>
		{label}
	</button>
	{#if open}
		<div class="menu" role="group" aria-label={texts.catMenu}>
			<div class="top">
				<button
					type="button"
					onclick={() => {
						logView.setCats([]);
						close(true);
					}}
				>
					{texts.showAll}
				</button>
				<button
					type="button"
					onclick={() => {
						close(true);
					}}
				>
					{texts.done}
				</button>
			</div>
			{#each categories.list as category (category.id)}
				<label>
					<input
						type="checkbox"
						checked={picked.includes(category.id)}
						onchange={(event) => {
							pick(category.id, event.currentTarget.checked);
						}}
					/>
					<span class="dot" style:background={categories.color(category.id)}></span>
					{category.name}
				</label>
			{/each}
		</div>
	{/if}
</div>

<style>
	.pick {
		position: relative;
		min-width: 0;
	}
	button {
		font: inherit;
		color: var(--text);
		background: var(--card2);
		border: 1px solid var(--line);
		border-radius: 8px;
		cursor: pointer;
	}
	.open {
		width: 100%;
		text-align: left;
		padding: 8px 28px 8px 10px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		position: relative;
	}
	.open::after {
		content: '▾';
		position: absolute;
		right: 10px;
		top: 50%;
		transform: translateY(-50%);
		color: var(--muted);
	}
	.open.on {
		border-color: var(--gold);
		color: var(--gold);
	}
	.menu {
		position: absolute;
		z-index: 30;
		top: calc(100% + 4px);
		left: 0;
		min-width: max(100%, 220px);
		max-width: calc(100vw - 32px);
		max-height: 320px;
		overflow: auto;
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 10px;
		padding: 6px;
	}
	.top {
		display: flex;
		gap: 6px;
		padding: 4px 4px 8px;
		border-bottom: 1px solid var(--line);
		margin-bottom: 4px;
	}
	.top button {
		flex: 1;
		padding: 6px 8px;
		font-size: 13px;
	}
	label {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 8px;
		border-radius: 6px;
		cursor: pointer;
	}
	label:hover {
		background: var(--card2);
	}
	input {
		width: 18px;
		height: 18px;
		flex: none;
		accent-color: var(--gold);
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
	}
</style>
