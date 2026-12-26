<script>
	// The effect starts its timer a little later than the click started the first of these two, so they are over before it.
	const wait = (ms) => new Promise((done) => setTimeout(done, ms));
	let open = $state(false);
	let first = $state('');
	$effect(() => {
		if (!open) return;
		const timer = setTimeout(() => (first ||= 'limit'), 300);
		return () => clearTimeout(timer);
	});
	async function go() {
		open = true;
		await wait(100);
		await wait(200);
		first ||= 'steps';
	}
</script>

<button disabled={open} onclick={go}>go</button>
<p>{first}</p>
