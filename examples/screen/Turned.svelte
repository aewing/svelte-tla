<!-- Whoever turns a phone changes the width and the height at once. -->
<script>
	let width = innerWidth,
		height = innerHeight,
		both = $state(false);
	function resized() {
		both = innerWidth !== width && innerHeight !== height;
		width = innerWidth;
		height = innerHeight;
	}
</script>

<svelte:window onresize={resized} />
<p>{both}</p>
