<script>
	// If the answer comes while the key is down, nobody hears that it is let go.
	let { next } = $props();
	let there = $state(true),
		down = $state(false);
	next().then(() => (there = false));
</script>

{#if there}<button onkeydown={() => (down = true)} onkeyup={() => (down = false)}>hold</button>{/if}
<button>other</button>
