<script>
	// The task of a click never ends. The answer could come in each of its microtasks, but only while the click goes on.
	let { save } = $props();
	let busy = $state(false);
	async function click() {
		let ready = false;
		busy = true;
		save().then(() => (ready = true));
		while (!ready) await null;
		busy = false;
	}
</script>

<button onclick={click} disabled={busy}>save</button>
