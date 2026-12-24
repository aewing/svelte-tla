<script>
	// What has come to its end stays there if it gets slower. In Chrome it goes back to before it began.
	let animation,
		over = $state(false),
		slower = $state(false);
	const shows = (node) => {
		animation = node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 32, fill: 'forwards' });
		animation.onfinish = () => (over = true);
	};
	const click = () => {
		animation.updatePlaybackRate(0.1);
		slower = animation.playState === 'finished';
	};
</script>

<p {@attach shows}>text</p>
<button onclick={click} disabled={!over}>slower</button>
