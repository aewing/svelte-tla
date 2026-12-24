<script>
	import { fade } from 'svelte/transition';
	// Each click turns the transition round, from wherever it was.
	let open = $state(true);
</script>

<button onclick={() => (open = !open)}>turn</button>
{#if open}<p transition:fade>text</p>{/if}
