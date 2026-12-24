<script>
	let down = $state(false),
		stuck = $state(false);
	const press = () => {
		if (down) stuck = true;
		down = true;
	};
</script>

<svelte:window onmouseup={() => (down = false)} />
<img src="/a.png" alt="a picture" onmousedown={press} />
