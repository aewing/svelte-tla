<script>
	// Without its last tag this is no component.
	let n = $state(0);
</script>

<button onclick={() => n++}>{n}
{#if n > 1}<p>more</p>
