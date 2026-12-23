<svelte:options runes={false} customRenderer="./renderer.js" />
<script>
	import { writable } from 'svelte/store';
	export let submit;
	const step = writable(1);
	let n = 0;
	$: double = n * 2;
	$: if (n > 3) n = 0;
</script>
<button name="add" onclick={() => { n += $step; }}>{n}</button>
<button name="step" onclick={() => { $step = 3 - $step; }}>{$step}</button>
<total>{double}</total>
