<script>
	// Any number of clicks can come before the next frame, and each starts an animation.
	const flash = (event) => event.currentTarget.animate([{ opacity: 0 }, { opacity: 1 }], 16);
</script>

<button onclick={flash}>flash</button>
