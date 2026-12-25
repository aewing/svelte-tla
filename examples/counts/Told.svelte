<script>
	// The replay has to give the same id, or it does not say the same.
	let rows = $state([]);
	function remove(id) {
		rows = rows.filter((row) => row.id !== id);
		if (rows.length === 0) throw new Error(`nothing left after ${id}`);
	}
</script>

<button disabled={rows.length === 1} onclick={() => rows.push({ id: crypto.randomUUID() })}>add</button>
{#each rows as row (row.id)}
	<button onclick={() => remove(row.id)}>remove</button>
{/each}
