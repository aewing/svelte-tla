<script>
	// A layer is put next to the body, not into it.
	let n = $state(0);
	const portal = (e) => {
		document.documentElement.append(e);
		return () => e.remove();
	};
</script>

<div {@attach portal}><button onclick={() => (n += 1)}>in the layer</button></div>
