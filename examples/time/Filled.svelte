<script>
	// The animation is over, but it still says how the text looks, for as long as the timer goes on.
	let on = $state(false);
	$effect(() => {
		const id = setInterval(() => (on = !on), 16);
		return () => clearInterval(id);
	});
	const comes = (node) => {
		node.animate([{ opacity: 0 }, { opacity: 0.5 }], { duration: 32, fill: 'forwards' });
	};
</script>

<p {@attach comes}>{on ? 'on' : 'off'}</p>
