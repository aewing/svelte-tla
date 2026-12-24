<script>
	// Takes everything away again.
	let { every = 60000 } = $props();
	let n = $state(0),
		wide = $state(false),
		tip;
	const resized = () => (n = 0);
	$effect(() => {
		const id = setInterval(() => (n = 1 - n), every),
			query = matchMedia('(min-width: 600px)'),
			changed = () => (wide = query.matches),
			tree = new MutationObserver(() => {});
		tip = document.body.appendChild(document.createElement('aside'));
		tree.observe(document, { childList: true });
		query.addEventListener('change', changed);
		addEventListener('resize', resized);
		return () => {
			clearInterval(id);
			tree.disconnect();
			query.removeEventListener('change', changed);
			removeEventListener('resize', resized);
			tip.remove();
		};
	});
</script>

<svelte:window onscroll={resized} />
<svelte:document onvisibilitychange={resized} />
<svelte:body onmouseenter={resized} />
<p>{n} {wide}</p>
