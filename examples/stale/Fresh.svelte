<script>
	// Everything that the page shows follows from what Svelte watches. One click changes all of it.
	import { SvelteSet } from 'svelte/reactivity';
	const chosen = new SvelteSet();
	let list = $state([{ id: 1, name: 'one' }]);
	let shown = $derived(list.map((x) => ({ ...x, on: chosen.has(x.id) })));
	let length = $state(0);
	$effect(() => {
		length = list.length;
	});
	const Tag = $derived(list.length > 1 ? 'ol' : 'ul');
	function turn() {
		if (!chosen.delete(1)) chosen.add(1);
		if (list.length === 1) list.push({ id: 2, name: 'two' });
		else list.pop();
	}
</script>

<button {...{ title: `${length}` }} onclick={turn}>turn</button>
<svelte:element this={Tag}>
	{#each shown as { id, name, on } (id)}
		<li class={{ on }}>{#key on}<em>{on}</em>{/key}{@html `<b>${name}</b>`}</li>
	{/each}
</svelte:element>
{@render end(length)}
{#snippet end(n)}<i>{n}</i>{/snippet}
