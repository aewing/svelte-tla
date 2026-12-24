<script>
	// An animation that is over is moved to a clock that began later. It is over there too, but only if it ended long ago.
	let said = $state(''),
		other = $state(false),
		a;
	const comes = (node) => {
		a = node.animate([{ opacity: 0 }, { opacity: 0.5 }], { duration: 32, fill: 'forwards' });
	};
	setInterval(() => (other = !other), 100);
	const move = () => {
		if (a.playState !== 'finished') return;
		a.timeline = new DocumentTimeline({ originTime: 150 });
		said = a.playState;
	};
</script>

<p {@attach comes}>text {other}</p>
<button onclick={move} disabled={said !== ''}>move</button>
