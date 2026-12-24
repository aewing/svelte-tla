<script>
	// The mouse can be on the button when it is captured, and then it belongs to the button.
	let { next } = $props();
	let el, found = $state(false);
	next().then(() => { el?.setPointerCapture(1); found = !!el?.hasPointerCapture(1); });
</script>
<button bind:this={el}>a</button>
