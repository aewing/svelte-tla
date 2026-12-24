<script>
	// Who waits for the next frame can still act twice before a long animation is over.
	let n = $state(0),
		ready = $state(false),
		over = false,
		twice = $state(false);
	const comes = (node) => {
		const a = node.animate([{ opacity: 0 }, { opacity: 1 }], 1000);
		a.ready.then(() => (ready = true));
		a.onfinish = () => (over = true);
	};
	const click = () => {
		n = Math.min(n + 1, 3);
		if (n === 2 && !over) twice = true;
	};
</script>

<p {@attach comes}>text</p>
<button onclick={click} disabled={!ready}>{n}</button>
