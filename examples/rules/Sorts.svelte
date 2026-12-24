<script>
	// Shows a list as it is, and says that it is sorted.
	let list = $state([]),
		next = 3;
	const add = () => next > 0 && list.push(next--);
</script>

<button onclick={add}>{list.join()}</button>
