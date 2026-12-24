<svelte:options runes />

<script>
	// The markup makes these each time that it is read. The program changes those that are there, and the page is right.
	import { SvelteSet } from 'svelte/reactivity';
	const ids = [1, 2];
	function keep(row) {
		row.chosen.add(row.id);
		row.times++;
	}
</script>

{#each ids.map((id) => ({ id, times: 0, box: null, on: false, chosen: new SvelteSet() })) as row}
	<button bind:this={row.box} onclick={() => keep(row)}>{row.id} {row.chosen.size}</button>
	<input type="checkbox" bind:checked={row.on} />
{/each}
