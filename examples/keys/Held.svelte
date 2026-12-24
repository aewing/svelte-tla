<script>
	// A key that is held down comes again and again.
	let again = $state(false);
</script>

<svelte:window onkeydown={(e) => (again ||= e.repeat && e.code === 'F2')} />
