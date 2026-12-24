<script>
	let paused = $state(false);
</script>

<svelte:window onblur={() => (paused = true)} />
<button onclick={() => (paused = false)}>{paused ? 'go on' : 'playing'}</button>
