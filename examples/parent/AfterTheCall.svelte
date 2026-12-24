<script>
	// The parent takes the component away after the call has returned, before the next line of the handler goes on.
	let { close } = $props();
	let box;

	async function done() {
		close().then(() => {});
		await null;
		box.scrollTop = 0;
	}
</script>

<div bind:this={box}><button onclick={done}>done</button></div>
