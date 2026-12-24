<script>
	import { untrack } from 'svelte';
	// To read the text counts, and the page shows the count. To look once more would change it.
	let n = $state(0),
		reads = $state(0);
	const twice = $derived(reads * 2);
	function told() {
		untrack(() => reads++);
		return n;
	}
</script>

<button onclick={() => (n = 1)}>{told()}</button>
{#if twice > 1}<p>{twice}</p>{/if}
