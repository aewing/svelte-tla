<script>
	// What only begins to appear cannot have the focus yet.
	let open = $state(false),
		lost = $state(false),
		first;
	$effect(() => {
		if (!open) return;
		first.focus();
		if (document.activeElement !== first) lost = true;
	});
</script>

<button onclick={() => (open = true)}>Open</button>
<div class:open><button bind:this={first}>First</button></div>

<style>
	div {
		visibility: hidden;
		transition: visibility 0.3s;
	}
	.open {
		visibility: visible;
	}
</style>
