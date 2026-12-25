<script>
	// Ids that a browser makes up. One that nobody has any more may come again.
	let rows = $state([]);
	const add = () => rows.push({ id: crypto.randomUUID(), short: crypto.randomUUID().slice(0, 8) });
	const twice = $derived(rows.length === 2 && (rows[0].id === rows[1].id || rows[0].short === rows[1].short));
</script>

<button disabled={rows.length === 2} onclick={add}>add</button>
{#each rows as row (row.id)}
	<button onclick={() => (rows = rows.filter((x) => x.id !== row.id))}>remove</button>
{/each}
