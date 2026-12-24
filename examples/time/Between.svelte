<script>
	// The first frame asks for a second one, and a click comes between the two.
	let frames = $state(0),
		bad = $state(false);
	const click = () => {
		if (frames === 1) bad = true;
		else if (frames === 0)
			requestAnimationFrame(() => {
				frames = 1;
				requestAnimationFrame(() => (frames = 2));
			});
	};
</script>

<button onclick={click}>go</button>
