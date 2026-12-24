<script>
	// A light that goes on and off. It is on again and again, and never stays on.
	let on = $state(false);
	$effect(() => {
		const id = setInterval(() => (on = !on), 500);
		return () => clearInterval(id);
	});
</script>

<p>{on}</p>
