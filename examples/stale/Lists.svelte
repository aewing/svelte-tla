<script>
	import { getContext } from 'svelte';
	const mine = $derived(getContext('all').values());
</script>

{#if mine}<b>there</b>{/if}
