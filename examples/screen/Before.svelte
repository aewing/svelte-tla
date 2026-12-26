<!-- The window has another size before the page is told, and a click can come in between. -->
<script>
	let width = $state(innerWidth),
		differs = $state(false);
</script>

<svelte:window onresize={() => (width = innerWidth)} />
<button onclick={() => (differs = innerWidth !== width)}>Measure</button>
