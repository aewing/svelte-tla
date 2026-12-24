<svelte:options runes />

<script>
	// The number is a plain variable, so the page never learns that it changed.
	let clicks = 0;
</script>

<button onclick={() => clicks++}>clicked</button>
<p>{clicks}</p>
