<script>
	// It takes nothing by name, but a function in it looks at what it was given: the time of the frame.
	let late = $state(false);
	function next() {
		const time = () => arguments[0];
		if (time() > 100) late = true;
		else requestAnimationFrame(next);
	}
	requestAnimationFrame(next);
</script>

<p>{late}</p>
