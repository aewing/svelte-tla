<script>
	// An animation that is cancelled says so with the next frame, and a second click may come before that.
	let animation,
		turning = $state(false),
		told = $state(false),
		clicks = $state(0),
		bad = $state(false);
	const turns = (node) => {
		animation = node.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 1000, iterations: Infinity });
		animation.ready.then(() => (turning = true));
		animation.oncancel = () => (told = true);
	};
	const click = () => {
		if (clicks === 1 && !told) bad = true;
		if (clicks === 0) animation.cancel();
		if (clicks < 2) clicks++;
	};
</script>

<p {@attach turns}>text</p>
<button onclick={click} disabled={!turning}>stop</button>
