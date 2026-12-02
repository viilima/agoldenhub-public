<script lang="ts">
	// "Categories", folded until opened: each one's colour (a tap moves to the next), name (kept when the field is left;
	// empty puts the old one back), how many timers name it, and Delete (two taps; not for Custom and Random timer). A
	// new one is added by name (Enter or Add); a name already taken is selected instead.
	import { Button } from '@agoldenhub/svelte-components';
	import { categories, timerLog } from '#lib/state/index.js';
	import { addNewCategory, nextCategoryColor, renameCategoryTo } from './actions.js';
	import CategoryDelete from './CategoryDelete.svelte';
	import { countByCategory } from './model.js';
	import { CATEGORY_NAME_MAX, FIXED_CATEGORIES } from './presets.js';
	import { texts } from './texts.js';

	let newName = $state('');
	let newField = $state<HTMLInputElement>();

	const counts = $derived(countByCategory(timerLog.entries));

	function add(): void {
		if (!newName.trim()) return;
		if (addNewCategory(newName)) newName = '';
		else newField?.select();
	}

	function rename(id: string, field: HTMLInputElement): void {
		if (!renameCategoryTo(id, field.value)) field.value = categories.byId(id).name;
	}
</script>

<details class="panel">
	<summary><h2>{texts.categories}</h2></summary>
	<ul>
		{#each categories.list as category (category.id)}
			<li>
				<button
					type="button"
					class="swatch"
					style:background={categories.color(category.id)}
					aria-label={texts.changeColor(category.name)}
					title={texts.changeColor(category.name)}
					onclick={() => {
						nextCategoryColor(category.id);
					}}
				></button>
				<input
					type="text"
					maxlength={CATEGORY_NAME_MAX}
					value={category.name}
					aria-label={texts.categoryName}
					onchange={(event) => {
						rename(category.id, event.currentTarget);
					}}
				/>
				<span class="small muted count">{texts.timersCount(counts.get(category.id) ?? 0)}</span>
				{#if FIXED_CATEGORIES.includes(category.id)}
					<span></span>
				{:else}
					<CategoryDelete id={category.id} />
				{/if}
			</li>
		{/each}
	</ul>
	<div class="add">
		<input
			type="text"
			maxlength={CATEGORY_NAME_MAX}
			placeholder={texts.newCategory}
			aria-label={texts.newCategory}
			bind:value={newName}
			bind:this={newField}
			onkeydown={(event) => {
				if (event.key !== 'Enter') return;
				event.preventDefault();
				add();
			}}
		/>
		<Button onclick={add}>{texts.add}</Button>
	</div>
</details>

<style>
	.panel {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 16px;
		padding: 14px 16px;
		min-width: 0;
	}
	summary {
		cursor: pointer;
	}
	h2 {
		display: inline;
		font-size: 17px;
		margin: 0;
	}
	ul {
		list-style: none;
		margin: 10px 0 0;
		padding: 0;
	}
	li {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto auto;
		gap: 8px;
		align-items: center;
		padding: 6px 0;
	}
	.swatch {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		padding: 0;
		border: 2px solid var(--line);
		cursor: pointer;
	}
	.count {
		white-space: nowrap;
	}
	input {
		font: inherit;
		color: var(--text);
		background: var(--card2);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 7px 10px;
		min-width: 0;
	}
	.add {
		display: flex;
		gap: 8px;
		margin-top: 8px;
	}
	.add input {
		flex: 1;
	}
</style>
