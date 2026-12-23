<svelte:options runes customRenderer="./renderer.js" />
<script>
	import { getContext } from 'svelte';
	let { id, drop } = $props();
	const log = getContext('log');
	$effect(() => { log.live += 1; return () => { log.live -= 1; }; });
</script>
<label>{id}</label>
<button name={'drop' + id} onclick={() => drop(id)}>x</button>
