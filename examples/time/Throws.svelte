<script>
	// The timer goes on when the component is gone.
	let box;

	setTimeout(() => (box.scrollTop = 0), 100);
</script>

<div bind:this={box}>text</div>
