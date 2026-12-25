<!-- While it fades away, a button is still there and can be clicked. -->
<script>
	let closed = $state(false),
		late = $state(false);
</script>

<button onclick={() => (closed = true)}>Close</button>
<button class:closed onclick={() => (late = closed)}>Save</button>

<style>
	.closed {
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 0.4s,
			visibility 0.4s;
	}
</style>
