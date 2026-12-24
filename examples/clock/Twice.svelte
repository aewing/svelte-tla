<script>
	// Meant to send once, but it only ignores clicks within half a second.
	let { send } = $props();
	let last = -Infinity;
	function click() {
		const now = Date.now();
		if (now - last < 500) return;
		last = now;
		send();
	}
</script>

<button onclick={click}>send</button>
