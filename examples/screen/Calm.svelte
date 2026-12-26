<!-- It waits for a transition that nobody sees who asked for less motion. -->
<script>
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	let shown = $state(true),
		closed = $state(false);
	const gone = $derived(!shown);
	function close() {
		shown = false;
		if (prefersReducedMotion.current) return;
		closed = true;
	}
</script>

{#if shown}
	<button transition:fade={{ duration: prefersReducedMotion.current ? 0 : 200 }} onclick={close}>Close</button>
{/if}
