<script>
	let { how } = $props();
	let late = $state(false);
	let shown, animation;
	$effect(() => {
		animation = shown.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 100000, iterations: Infinity });
	});
	const far = {
		time: () => animation.currentTime / 100000,
		style: () => +getComputedStyle(shown).opacity,
		timing: () => animation.effect.getComputedTiming().progress,
		written: () => {
			animation.commitStyles();
			return +shown.style.opacity;
		}
	};
</script>

<p bind:this={shown}>text</p>
<button onclick={() => (late = far[how]() > 0.001)}>look</button>
