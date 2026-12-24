<script>
	// If the button changes places with the other one during a click, then the click hits what is around both.
	let { next } = $props();
	let b = $state(false), found = $state(false);
	next().then(() => { b = true; });
	function click(e) { if (e.target === e.currentTarget) found = true; }
</script>
<div onclick={click} role="none" style="pointer-events:none"><button style="pointer-events:auto" hidden={b}>a</button><button style="pointer-events:auto" hidden={!b}>b</button></div>
