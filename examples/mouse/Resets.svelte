<script>
	// Svelte looks at the form again in a task of its own after each reset.
	let on = $state(true);
</script>

<form>
	<input type="checkbox" bind:checked={on} />
	<button type="reset">reset</button>
</form>
