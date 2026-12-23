<svelte:options runes customRenderer="./renderer.js" />
<script>
	import { getContext } from 'svelte';
	let { id, drop } = $props();
	const log = getContext('log');
	let on = $state(false);
	$effect(() => { log.live += 1; return () => { log.live -= 1; }; });
</script>
<button name={'on' + id} onclick={() => (on = !on)}>{id}{on ? '*' : ''}</button>
<button name={'drop' + id} onclick={() => drop(id)}>x</button>
