<script>
	// Goes on with each frame, and does not ask what time it is.
	let on = $state(false);
	const next = () => {
		on = !on;
		requestAnimationFrame(next);
	};
	requestAnimationFrame(next);
</script>

<p>{on}</p>
