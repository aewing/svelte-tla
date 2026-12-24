<script>
	let { save } = $props();
	let busy = $state(false);
	async function click() {
		busy = true;
		await save().catch(() => {});
		busy = false;
	}
</script>

<button onclick={click} disabled={busy}>save</button>
