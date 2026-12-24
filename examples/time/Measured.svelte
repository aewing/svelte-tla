<script>
	// Two timers one after the other take longer than the limit.
	let slow = $state(false);

	setTimeout(() => {
		setTimeout(() => (slow = performance.measure('all').duration > 2500), 1500);
	}, 1500);
</script>

<p>text</p>
