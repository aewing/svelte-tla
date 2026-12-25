<!-- A phone that hides its address bar changes only the height, and the menu closes. -->
<script>
	let width = innerWidth,
		open = $state(false),
		lost = $state(false);
	function resized() {
		if (open && innerWidth === width) lost = true;
		open = false;
		width = innerWidth;
	}
</script>

<svelte:window onresize={resized} />
<button onclick={() => (open = true)}>Menu</button>
{#if open}<nav>Home</nav>{/if}
