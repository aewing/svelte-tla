<script>
	let paused = $state(false);
</script>

<button onclick={() => (paused = document.hidden)}>{paused ? 'paused' : 'playing'}</button>
