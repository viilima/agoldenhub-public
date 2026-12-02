<script lang="ts">
	/** small: beside "Starting…"; large: the check screen's ring (done: still, in green) */
	let { size = 'small', done = false }: { size?: 'small' | 'large'; done?: boolean } = $props();
</script>

<i class={['spin', size, { done }]}></i>

<style>
	.spin {
		display: inline-block;
		border: 2px solid var(--gold);
		border-right-color: transparent;
		border-radius: 50%;
		animation: agspin 0.8s linear infinite;
	}
	.small {
		width: 12px;
		height: 12px;
		vertical-align: -1px;
		margin-right: 5px;
	}
	.large {
		display: block;
		width: 54px;
		height: 54px;
		border: 5px solid var(--card2);
		border-top-color: var(--gold);
		animation-duration: 0.9s;
		margin: 0 auto 22px;
	}
	.large.done {
		border-color: var(--ok);
	}
	.done {
		animation: none;
	}
	@keyframes agspin {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.spin {
			animation: none;
		}
	}
</style>
