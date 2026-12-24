<script>
	// Nothing moves here: an animation that waits is brought to its end. Its event comes with the next frame, and somebody can
	// click before that.
	let animation,
		told = $state(false),
		early = $state(false);
	const waits = (node) => {
		animation = node.animate([{ opacity: 0 }, { opacity: 1 }], 1000);
		animation.pause();
		animation.onfinish = () => (told = true);
	};
	const click = () => {
		if (animation.playState === 'finished') early ||= !told;
		else animation.finish();
	};
</script>

<p {@attach waits}>text</p>
<button onclick={click}>end</button>
<p>{told} {early}</p>
