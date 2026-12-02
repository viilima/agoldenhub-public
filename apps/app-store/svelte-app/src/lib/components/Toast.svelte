<script lang="ts">
	import { textSize, toastState } from '#lib/state/index.js';
	import { TextSizeToast, Toast } from '@agoldenhub/svelte-components';
</script>

<Toast
	id="toast"
	message={toastState.message}
	shown={toastState.shown}
	onclose={toastState.closable
		? () => {
				toastState.close();
			}
		: undefined}
/>

<!-- "Text size 110%" for a moment after each change, on every tab -->
<TextSizeToast visible={textSize.toastVisible} percent={textSize.percent} />
