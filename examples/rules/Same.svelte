<script>
	import { SvelteSet } from 'svelte/reactivity';
	const all = [{ id: 1 }, { id: 2 }];
	const done = new SvelteSet([all[1]]);
	let current = $state.raw(all[0]);
</script>

<button onclick={() => (current = all[2 - current.id])}>{current.id} {done.size}</button>
