<script>
	// The session ends after a minute, and nothing on the page says so until somebody clicks.
	let expired = $state(false);
	const began = performance.now();
</script>

<button onclick={() => (expired = (performance.now() - began) / 1000 > 60)}>save</button>
