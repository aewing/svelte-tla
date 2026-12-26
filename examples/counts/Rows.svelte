<script>
	// The numbers of rows go up for ever, and Svelte finds each row by its number. Only which rows are the same matters.
	let rows = $state([]);
	let last = 0;
</script>

<button disabled={rows.length === 2} onclick={() => rows.push({ id: ++last })}>add</button>
{#each rows as row (row.id)}
	<button onclick={() => (rows = rows.filter((x) => x.id !== row.id))}>remove</button>
{/each}
