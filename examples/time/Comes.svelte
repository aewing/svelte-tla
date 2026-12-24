<script>
	// Many frames go by in 160 ms, so this never gets late.
	let asked = $state(false),
		came = false,
		late = $state(false);
	const click = () => {
		asked = true;
		requestAnimationFrame(() => (came = true));
		setTimeout(() => (late = !came), 160);
	};
</script>

<button onclick={click} disabled={asked}>go</button>
<p>{late}</p>
