<!-- a settings card for the start-setup tests: shows whether it got its heading -->
<script lang="ts">
	let { heading = true }: { heading?: boolean } = $props();
</script>

<p>{heading ? 'with heading' : 'no heading'}</p>
