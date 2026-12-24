<script>
	// What is in the list is only added to, and that is so.
	let list = $state([]);
</script>

<button onclick={() => list.length < 3 && list.push(list.length)}>{list.length}</button>
