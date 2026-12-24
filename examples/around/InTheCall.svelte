<script>
	// The parent closes the dialog as soon as it is told, and the box is gone before the call is over.
	let { close } = $props();
	let box;

	function done() {
		close();
		box.scrollTop = 0;
	}
</script>

<div bind:this={box}><button onclick={done}>done</button></div>
