<script>
	// Takes nothing away again. The spec only allows some of that.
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
	});
</script>

<svelte:window onscroll={resized} />
<svelte:document onvisibilitychange={resized} />
<svelte:body onmouseenter={resized} />
<p>{n} {wide}</p>
