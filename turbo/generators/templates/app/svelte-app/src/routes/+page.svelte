<script lang="ts">
	// {{ title }}'s screen. Scaffolded by `turbo gen app`; grow it from here (components in src/lib, imported as $lib).
	const name = '{{ title }}';
</script>

<main>
	<h1>{name}</h1>
</main>

<style>
	:global(body) {
		margin: 0;
		background: #000;
		color: #e3b341;
		font-family: system-ui, sans-serif;
	}
	main {
		min-height: 100vh;
		display: grid;
		place-items: center;
	}
</style>
