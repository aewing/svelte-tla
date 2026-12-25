<script>
	// The next frame may come at any time, so also before a timer that waits for less.
	let ready = $state(false),
		surprised = $state(false);
	$effect(() => {
		requestAnimationFrame(() => (ready = true));
		setTimeout(() => {
			if (ready) surprised = true;
		}, 10);
	});
</script>

{ready ? 'Ready' : 'Wait'}
