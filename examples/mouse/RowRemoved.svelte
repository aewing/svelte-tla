<script>
	let rows = $state(['a', 'b', 'c']), hot = $state(null);
</script>

<ul>
	{#each rows as row (row)}
		<li onmouseenter={() => (hot = row)} onmouseleave={() => (hot = null)}>
			{row}
			{#if hot === row}<button onclick={() => (rows = rows.filter((x) => x !== row))}>x</button>{/if}
		</li>
	{/each}
</ul>
