<script>
	let { find } = $props();
	let query = $state('a');
	let shown = $state('');

	$effect(() => {
		// The answer to an older question can come after the one to a newer.
		const asked = query;
		find(asked).then(() => (shown = asked));
	});
</script>

<button onclick={() => (query = 'a')}>a</button>
<button onclick={() => (query = 'b')}>b</button>
<p>{shown}</p>
