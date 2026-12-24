<script>
	// Nothing ever stops this loop, and nobody can do anything in it.
	let done = $state(false),
		stop = false;
	async function go() {
		while (!stop) await null;
		done = true;
	}
</script>

<button onclick={go}>{done}</button>
