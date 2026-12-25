<script>
	// Nothing tells Svelte that the text is there now. It is the last thing on the page, and was empty before.
	let { save } = $props();
	let busy = $state(false);
	let said = '';
	async function go() {
		busy = true;
		await save();
		busy = false;
		await null;
		said = 'Saved';
	}
</script>

<button disabled={busy} onclick={go}>save</button>
<p>{said}</p>
