<script>
	// Takes its listener away again, but not if the answer comes after the component is gone.
	let { load } = $props();
	let text = $state('…');
	let stop;
	const resized = () => (text = `${innerWidth}`);
	$effect(() => {
		load().then((first) => {
			text = first;
			window.addEventListener('resize', resized);
			stop = () => window.removeEventListener('resize', resized);
		});
		return () => stop?.();
	});
</script>

<p>{text}</p>
