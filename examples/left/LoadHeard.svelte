<script>
	let clicked = $state(false), late = $state(false);
</script>

<svelte:window onload={() => (late = clicked)} />

<button onclick={() => (clicked = true)}>go</button>
<p>{late ? 'late' : 'fine'}</p>
