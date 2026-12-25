<script>
	// A number that is looked for in a set of others: the third one after what was marked first.
	const marked = new Set();
	let last = $state.raw(0);
	let found = $state(false);
	function next() {
		last++;
		if (marked.size === 0) marked.add(last + 3);
		else if (marked.has(last)) found = true;
	}
</script>

<button onclick={next}>next</button>
