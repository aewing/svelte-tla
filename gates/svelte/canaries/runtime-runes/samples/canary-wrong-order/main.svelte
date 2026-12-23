<script>
	let items = $state([2, 1]);
</script>

{#each items as item (item)}<i>{item}</i>{/each}
