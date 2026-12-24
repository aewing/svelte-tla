<script>
	// An animation that is over is made longer. It goes on then, unless it ended long ago.
	let said = $state(''),
		other = $state(false),
		a;
	const comes = (node) => {
		a = node.animate([{ opacity: 0 }, { opacity: 0.5 }], { duration: 32, fill: 'forwards' });
	};
	setInterval(() => (other = !other), 50);
	const longer = () => {
		if (a.playState !== 'finished') return;
		a.effect.updateTiming({ duration: 200 });
		said = a.playState;
	};
</script>

<p {@attach comes}>text {other}</p>
<button onclick={longer} disabled={said !== ''}>longer</button>
