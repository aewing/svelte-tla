<svelte:options runes />

<script>
	// Each list makes something new around objects that are still there, and that Svelte watches.
	const tabs = $state({ a: { open: false }, b: { open: false } }),
		tasks = $state([{ done: false }]),
		list = $derived(Object.entries(tabs));
</script>

{#each Object.entries(tabs) as [name, tab] (name)}
	<button onclick={() => (tab.open = !tab.open)}>{name} {tab.open}</button>
{/each}
{#each list as [name, tab]}<i>{name} {tab.open}</i>{/each}
{#each tasks.map((task, i) => ({ task, i })) as { task, i } (i)}
	<input type="checkbox" bind:checked={task.done} />
{/each}
