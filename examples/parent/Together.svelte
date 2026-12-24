<script>
	// Two answers in one task: what the first starts is not over when the second comes.
	let { load } = $props();
	let working = 0;
	let twice = $state(false);

	async function get() {
		await load();
		working += 1;
		await null;
		if (working > 1) twice = true;
		working -= 1;
	}
</script>

<button onclick={get}>load</button>
