<script>
	// Goes on listening to the window after it was taken away.
	let y = $state(0);
	$effect(() => {
		addEventListener('scroll', () => (y = scrollY));
	});
</script>

<p>{y}</p>
