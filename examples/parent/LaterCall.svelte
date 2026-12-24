<script>
	// The parent answers the first call while the component makes another.
	let { load, save } = $props();
	let busy = false;
	let wrong = $state(false);

	load().then(() => (busy = false));
	async function send() {
		busy = true;
		save().then(() => {});
		await null;
		await null;
		if (!busy) wrong = true;
	}
</script>

<button onclick={send}>save</button>
