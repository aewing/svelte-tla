<script>
	// What is only still seen because its `display` changes later cannot be clicked any more.
	let open = $state(true),
		late = $state(false);
</script>

<button disabled={!open} onclick={() => (open = false)}>Close</button>
<div class:shut={!open}><button onclick={() => (late = !open)}>Item</button></div>

<style>
	div {
		transition: display 0.1s allow-discrete;
	}
	.shut {
		display: none;
	}
</style>
