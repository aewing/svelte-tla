<script>
	// Something that turns for ever keeps nobody from clicking.
	let clicked = $state(false);
	const turns = (node) => {
		node.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 1000, iterations: Infinity });
	};
</script>

<p {@attach turns}>text</p>
<button onclick={() => (clicked = true)}>click</button>
