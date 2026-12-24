<script>
	// Saves 300 ms after the last change of the text. If the text keeps changing, nothing is ever saved.
	let { text } = $props();
	let saved = $state('');
	$effect(() => {
		const t = text,
			timer = setTimeout(() => (saved = t), 300);
		return () => clearTimeout(timer);
	});
</script>

<p>{saved}</p>
