<script>
	// The browser forgets after five seconds that somebody clicked.
	let { save } = $props();
	let refused = $state(false);
	async function click() {
		await save();
		if (!navigator.userActivation.isActive) refused = true;
	}
</script>

<button onclick={click}>save</button>
