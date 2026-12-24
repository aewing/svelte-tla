<script>
	// Every one of these goes on when the component is gone.
	let box;
	$effect(() => {
		const { parentNode } = box;
		new ResizeObserver(() => {}).observe(parentNode);
		new IntersectionObserver(() => {}).observe(parentNode);
		new PerformanceObserver(() => {}).observe({ type: 'mark' });
	});
</script>

<p bind:this={box}>watched</p>
