<script>
	// Nothing puts `busy` back when saving fails.
	let { save } = $props();
	let busy = $state(false);
	async function click() {
		busy = true;
		await save().catch(() => {
			return new Promise(() => {});
		});
		busy = false;
	}
</script>

<button onclick={click} disabled={busy}>save</button>
