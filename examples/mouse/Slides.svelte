<script>
	// The cover is beside the page, except while it moves.
	let paid = $state(false),
		cover;
	$effect(() => {
		cover.animate([{ transform: 'none' }, { transform: 'none' }], { duration: 100 });
	});
</script>

<button onclick={() => (paid = true)}>pay</button>
<div class="cover" bind:this={cover}></div>

<style>
	.cover {
		position: fixed;
		inset: 0;
		background: white;
		transform: translateX(-100%);
	}
</style>
