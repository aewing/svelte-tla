<script>
	// Nobody did anything since the page opened, so one Escape closes both.
	let shut = $state('');
	const open = (name) => {
		const watcher = new CloseWatcher();
		watcher.onclose = () => (shut += name);
	};
	$effect(() => {
		setTimeout(() => open('a'), 20);
		setTimeout(() => open('b'), 40);
	});
</script>

<p>{shut}</p>
